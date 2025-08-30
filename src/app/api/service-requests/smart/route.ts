import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { ServiceRequest } from '@/models/ServiceRequest';
import { User } from '@/models/User';
import { suggestBestService, SuggestionCriteria } from '@/lib/location-utils';

// Smart service request creation with automatic admin assignment
export const POST = requireUser(async (req) => {
  try {
    await connectDB();

    // Only users can create service requests
    if (req.user!.role !== 'user') {
      return NextResponse.json(
        { error: 'Only users can create service requests' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      service,
      vehicle,
      location,
      notes,
      images = [],
      // Smart suggestion parameters
      userLocation, // { latitude, longitude }
      preferredRadius = 2,
      maxRadius = 10,
      autoAssign = true
    } = body;

    // Validation
    if (!service?.type || !service?.description || !vehicle || !location) {
      return NextResponse.json(
        { error: 'Service type, description, vehicle, and location are required' },
        { status: 400 }
      );
    }

    if (!userLocation?.latitude || !userLocation?.longitude) {
      return NextResponse.json(
        { error: 'User location is required for smart assignment' },
        { status: 400 }
      );
    }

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
        { error: 'No service providers available in your area' },
        { status: 404 }
      );
    }

    // Filter by service type if applicable
    let filteredProviders = serviceProviders;
    if (service.type && service.type !== 'other') {
      filteredProviders = serviceProviders.filter(provider => {
        // Check if any employees have the required specialty
        return provider.employees?.some((employee: any) => 
          employee.profile?.specialties?.some((specialty: string) => 
            specialty.toLowerCase().includes(service.type.toLowerCase())
          )
        ) || 
        // Or if the shop itself offers the service
        provider.profile?.specialties?.some((specialty: string) => 
          specialty.toLowerCase().includes(service.type.toLowerCase())
        );
      });

      // If no specialized providers found, fall back to all providers
      if (filteredProviders.length === 0) {
        filteredProviders = serviceProviders;
      }
    }

    // Get smart service suggestion
    const criteria: Partial<SuggestionCriteria> = {
      preferredRadius,
      maxRadius,
      weights: {
        distance: 0.4,
        rating: 0.3,
        responseTime: 0.2,
        reliability: 0.1
      }
    };

    const suggestion = suggestBestService(userLocation, filteredProviders, criteria);

    // Calculate pricing
    const baseFees: Record<string, number> = {
      battery: 45,
      tires: 85,
      towing: 120,
      lockout: 60,
      engine: 150,
      brakes: 200,
      electrical: 100,
      other: 75,
    };

    const baseFee = baseFees[service.type] || 75;
    
    // Apply distance-based pricing adjustment
    let distanceMultiplier = 1;
    if (suggestion.bestMatch) {
      // Add extra fee for distances over 2km
      if (suggestion.bestMatch.distance > 2) {
        distanceMultiplier = 1 + ((suggestion.bestMatch.distance - 2) * 0.1); // 10% per km over 2km
      }
    }

    const adjustedBaseFee = Math.round(baseFee * distanceMultiplier);
    const serviceFee = Math.round(adjustedBaseFee * 0.1);
    const total = adjustedBaseFee + serviceFee;

    // Create service request
    const serviceRequest = new ServiceRequest({
      userId: req.user!.id,
      service: {
        ...service,
        urgency: suggestion.status === 'no_service' ? 'high' : service.urgency || 'medium'
      },
      vehicle,
      location,
      notes,
      images,
      // Smart assignment
      adminId: autoAssign && suggestion.bestMatch ? suggestion.bestMatch._id : null,
      smartSuggestion: {
        algorithm: 'haversine_multi_criteria',
        userLocation,
        suggestion: {
          status: suggestion.status,
          bestMatchDistance: suggestion.bestMatch?.distance,
          totalProvidersFound: suggestion.totalFound,
          nearbyProvidersCount: suggestion.nearbyProviders.length,
          extendedProvidersCount: suggestion.extendedProviders.length
        },
        assignedProvider: suggestion.bestMatch ? {
          id: suggestion.bestMatch._id,
          name: suggestion.bestMatch.shopName || suggestion.bestMatch.name,
          distance: suggestion.bestMatch.distance,
          rating: suggestion.bestMatch.profile.rating,
          responseTime: suggestion.bestMatch.profile.responseTime
        } : null
      },
      pricing: {
        baseFee: adjustedBaseFee,
        serviceFee,
        additionalCharges: 0,
        total,
        currency: 'USD',
        distanceMultiplier
      },
      status: autoAssign && suggestion.bestMatch ? 'assigned' : 'pending'
    });

    await serviceRequest.save();

    // Populate user data
    await serviceRequest.populate('userId', 'name email phone');
    if (serviceRequest.adminId) {
      await serviceRequest.populate('adminId', 'name email shopName phone location');
    }

    return NextResponse.json({
      success: true,
      message: suggestion.bestMatch 
        ? `Service request created and assigned to ${suggestion.bestMatch.shopName || suggestion.bestMatch.name}`
        : 'Service request created. Searching for available providers...',
      request: serviceRequest,
      suggestion: {
        status: suggestion.status,
        message: suggestion.message,
        bestMatch: suggestion.bestMatch,
        alternatives: {
          nearby: suggestion.nearbyProviders.slice(1, 3), // First 2 alternatives
          extended: suggestion.extendedProviders.slice(0, 2) // First 2 extended options
        }
      },
      actionUrls: {
        adminDashboard: suggestion.bestMatch ? `/admin?request=${serviceRequest._id}` : null,
        trackRequest: `/dashboard?request=${serviceRequest._id}`,
        mechanicDashboard: `/mechanic?request=${serviceRequest._id}`
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Smart service request creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});