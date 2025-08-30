import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';
import { ServiceRequest } from '@/models/ServiceRequest';
import { suggestBestService, SuggestionCriteria } from '@/lib/location-utils';
import { authenticateUser } from '@/lib/auth-middleware';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    // Authenticate user
    const authResult = await authenticateUser(req);
    if (!authResult.success) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const body = await req.json();
    const { 
      latitude, 
      longitude, 
      serviceType,
      preferredRadius = 2,
      maxRadius = 10,
      weights 
    } = body;

    // Validate required parameters
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return NextResponse.json(
        { error: 'Valid latitude and longitude are required' },
        { status: 400 }
      );
    }

    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return NextResponse.json(
        { error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180' },
        { status: 400 }
      );
    }

    const userLocation = { latitude, longitude };

    // Find all admin users (service providers) with location data
    const serviceProviders = await User.find({
      role: 'admin',
      'location.latitude': { $exists: true, $ne: null },
      'location.longitude': { $exists: true, $ne: null },
      isActive: true
    })
    .populate('employees', 'name email profile location')
    .lean();

    if (serviceProviders.length === 0) {
      return NextResponse.json(
        { error: 'No service providers found in the system' },
        { status: 404 }
      );
    }

    // Filter by service type if specified
    let filteredProviders = serviceProviders;
    if (serviceType) {
      filteredProviders = serviceProviders.filter(provider => {
        // Check if any employees have the required specialty
        return provider.employees?.some((employee: any) => 
          employee.profile?.specialties?.some((specialty: string) => 
            specialty.toLowerCase().includes(serviceType.toLowerCase())
          )
        ) || 
        // Or if the shop itself offers the service
        provider.profile?.specialties?.some((specialty: string) => 
          specialty.toLowerCase().includes(serviceType.toLowerCase())
        );
      });
    }

    // Set up suggestion criteria
    const criteria: Partial<SuggestionCriteria> = {
      preferredRadius,
      maxRadius,
      weights: weights || {
        distance: 0.4,
        rating: 0.3,
        responseTime: 0.2,
        reliability: 0.1
      }
    };

    // Get smart service suggestions
    const suggestion = suggestBestService(userLocation, filteredProviders, criteria);

    // Log the suggestion for debugging
    console.log('Service suggestion result:', {
      userLocation,
      totalProviders: filteredProviders.length,
      status: suggestion.status,
      bestMatch: suggestion.bestMatch ? {
        name: suggestion.bestMatch.shopName || suggestion.bestMatch.name,
        distance: suggestion.bestMatch.distance
      } : null,
      nearbyCount: suggestion.nearbyProviders.length,
      extendedCount: suggestion.extendedProviders.length
    });

    return NextResponse.json({
      success: true,
      suggestion,
      searchCriteria: criteria,
      userLocation,
      // Include action URLs for service selection
      actionUrls: {
        createServiceRequest: '/api/service-requests',
        adminDashboard: suggestion.bestMatch ? `/admin?provider=${suggestion.bestMatch._id}` : null,
        mechanicDashboard: `/mechanic`
      }
    });

  } catch (error: any) {
    console.error('Service suggestion error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    // Authenticate user
    const authResult = await authenticateUser(req);
    if (!authResult.success) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { searchParams } = new URL(req.url);
    const latitude = parseFloat(searchParams.get('latitude') || '');
    const longitude = parseFloat(searchParams.get('longitude') || '');
    const radius = parseFloat(searchParams.get('radius') || '10');

    if (isNaN(latitude) || isNaN(longitude)) {
      return NextResponse.json(
        { error: 'Valid latitude and longitude are required' },
        { status: 400 }
      );
    }

    // Get all service providers within the specified radius
    const serviceProviders = await User.find({
      role: 'admin',
      'location.latitude': { $exists: true, $ne: null },
      'location.longitude': { $exists: true, $ne: null },
      isActive: true
    })
    .populate('employees', 'name email profile location')
    .lean();

    const userLocation = { latitude, longitude };
    
    // Calculate distances and filter by radius
    const providersWithDistance = serviceProviders
      .map(provider => {
        const distance = Math.sqrt(
          Math.pow((provider.location.latitude - latitude) * 111.32, 2) +
          Math.pow((provider.location.longitude - longitude) * 111.32 * Math.cos(latitude * Math.PI / 180), 2)
        );
        
        return {
          ...provider,
          distance: Math.round(distance * 100) / 100
        };
      })
      .filter(provider => provider.distance <= radius)
      .sort((a, b) => a.distance - b.distance);

    return NextResponse.json({
      success: true,
      providers: providersWithDistance,
      userLocation,
      totalFound: providersWithDistance.length,
      searchRadius: radius
    });

  } catch (error: any) {
    console.error('Get service providers error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}