import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import { findNearbyShops, calculateDistance } from '@/lib/location-utils';
import { getToken } from 'next-auth/jwt';

export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req });
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    const { latitude, longitude, radius = 2 } = await req.json();

    if (!latitude || !longitude) {
      return NextResponse.json({ 
        error: 'Latitude and longitude are required' 
      }, { status: 400 });
    }

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return NextResponse.json({ 
        error: 'Invalid coordinates format' 
      }, { status: 400 });
    }

    // Find all shops (admins) with location data
    const shops = await User.find({
      role: 'admin',
      isActive: true,
      'location.latitude': { $exists: true },
      'location.longitude': { $exists: true }
    }).select({
      name: 1,
      email: 1,
      phone: 1,
      shopName: 1,
      location: 1,
      'profile.rating': 1,
      'profile.completedJobs': 1
    }).lean();

    // Find mechanics for each shop
    const shopsWithEmployees = await Promise.all(
      shops.map(async (shop) => {
        const employees = await User.find({
          role: 'mechanic',
          shopId: shop._id,
          isActive: true
        }).select({
          name: 1,
          email: 1,
          location: 1,
          'profile.rating': 1,
          'profile.specialties': 1,
          'profile.yearsExperience': 1
        }).lean();

        return {
          ...shop,
          employees: employees.map(emp => ({
            _id: emp._id,
            name: emp.name,
            email: emp.email,
            profile: {
              rating: emp.profile?.rating || 0,
              specialties: emp.profile?.specialties || [],
              yearsExperience: emp.profile?.yearsExperience || 0
            },
            location: emp.location
          }))
        };
      })
    );

    // Calculate distances and filter by radius
    const userLocation = { latitude, longitude };
    const nearbyShops = findNearbyShops(userLocation, shopsWithEmployees, radius);

    // Sort by distance and rating
    const sortedShops = nearbyShops.sort((a, b) => {
      // Primary sort by distance
      if (a.distance !== b.distance) {
        return a.distance - b.distance;
      }
      // Secondary sort by rating (higher rating first)
      return (b.profile?.rating || 0) - (a.profile?.rating || 0);
    });

    return NextResponse.json({
      success: true,
      data: {
        shops: sortedShops,
        totalFound: sortedShops.length,
        searchRadius: radius,
        userLocation: { latitude, longitude }
      }
    });

  } catch (error) {
    console.error('Error finding nearby shops:', error);
    return NextResponse.json({
      error: 'Failed to find nearby shops',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = await getToken({ req });
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const latitude = parseFloat(searchParams.get('latitude') || '');
    const longitude = parseFloat(searchParams.get('longitude') || '');
    const radius = parseFloat(searchParams.get('radius') || '2');

    if (isNaN(latitude) || isNaN(longitude)) {
      return NextResponse.json({ 
        error: 'Valid latitude and longitude are required' 
      }, { status: 400 });
    }

    await connectDB();

    // Same logic as POST but using query parameters
    const shops = await User.find({
      role: 'admin',
      isActive: true,
      'location.latitude': { $exists: true },
      'location.longitude': { $exists: true }
    }).select({
      name: 1,
      email: 1,
      phone: 1,
      shopName: 1,
      location: 1,
      'profile.rating': 1,
      'profile.completedJobs': 1
    }).lean();

    const shopsWithEmployees = await Promise.all(
      shops.map(async (shop) => {
        const employees = await User.find({
          role: 'mechanic',
          shopId: shop._id,
          isActive: true
        }).select({
          name: 1,
          email: 1,
          location: 1,
          'profile.rating': 1,
          'profile.specialties': 1,
          'profile.yearsExperience': 1
        }).lean();

        return {
          ...shop,
          employees: employees.map(emp => ({
            _id: emp._id,
            name: emp.name,
            email: emp.email,
            profile: {
              rating: emp.profile?.rating || 0,
              specialties: emp.profile?.specialties || [],
              yearsExperience: emp.profile?.yearsExperience || 0
            },
            location: emp.location
          }))
        };
      })
    );

    const userLocation = { latitude, longitude };
    const nearbyShops = findNearbyShops(userLocation, shopsWithEmployees, radius);

    const sortedShops = nearbyShops.sort((a, b) => {
      if (a.distance !== b.distance) {
        return a.distance - b.distance;
      }
      return (b.profile?.rating || 0) - (a.profile?.rating || 0);
    });

    return NextResponse.json({
      success: true,
      data: {
        shops: sortedShops,
        totalFound: sortedShops.length,
        searchRadius: radius,
        userLocation: { latitude, longitude }
      }
    });

  } catch (error) {
    console.error('Error finding nearby shops (GET):', error);
    return NextResponse.json({
      error: 'Failed to find nearby shops',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}