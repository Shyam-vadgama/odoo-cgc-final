import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';
import { calculateDistance } from '@/lib/location-utils';

// GET: Fetch nearby mechanics using query parameters
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const latitude = parseFloat(searchParams.get('latitude') || '0');
    const longitude = parseFloat(searchParams.get('longitude') || '0');
    const radius = parseFloat(searchParams.get('radius') || '10'); // 10km radius

    if (!latitude || !longitude) {
      return NextResponse.json({ error: 'Latitude and longitude are required' }, { status: 400 });
    }

    await connectDB();

    // Find mechanics and admins with location data
    const mechanics = await User.find({
      role: { $in: ['mechanic', 'admin'] },
      isActive: true,
      'location.latitude': { $exists: true, $ne: null },
      'location.longitude': { $exists: true, $ne: null }
    }).select('-password').lean();

    // Calculate distance and filter by radius
    const mechanicsWithDistance = mechanics
      .map(mechanic => {
        const distance = calculateDistance(
          { latitude, longitude },
          { 
            latitude: mechanic.location.latitude,
            longitude: mechanic.location.longitude 
          }
        );
        return { ...mechanic, distance };
      })
      .filter(mechanic => mechanic.distance <= radius)
      .sort((a, b) => a.distance - b.distance);

    return NextResponse.json({
      success: true,
      mechanics: mechanicsWithDistance,
      total: mechanicsWithDistance.length,
      radius
    });
  } catch (error) {
    console.error('Error fetching nearby mechanics:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Fetch nearby mechanics using request body
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { latitude, longitude, radius = 10 } = body;

    if (!latitude || !longitude) {
      return NextResponse.json({ error: 'Latitude and longitude are required' }, { status: 400 });
    }

    await connectDB();

    // Find mechanics and admins with location data
    const mechanics = await User.find({
      role: { $in: ['mechanic', 'admin'] },
      isActive: true,
      'location.latitude': { $exists: true, $ne: null },
      'location.longitude': { $exists: true, $ne: null }
    }).select('-password').lean();

    // Calculate distance and filter by radius
    const mechanicsWithDistance = mechanics
      .map(mechanic => {
        const distance = calculateDistance(
          { latitude, longitude },
          { 
            latitude: mechanic.location.latitude,
            longitude: mechanic.location.longitude 
          }
        );
        return { ...mechanic, distance };
      })
      .filter(mechanic => mechanic.distance <= radius)
      .sort((a, b) => a.distance - b.distance);

    return NextResponse.json({
      success: true,
      mechanics: mechanicsWithDistance,
      total: mechanicsWithDistance.length,
      radius
    });
  } catch (error) {
    console.error('Error fetching nearby mechanics:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}