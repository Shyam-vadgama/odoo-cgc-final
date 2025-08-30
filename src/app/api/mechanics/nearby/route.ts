import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import User from '@/models/User';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const latitude = parseFloat(searchParams.get('latitude') || '0');
    const longitude = parseFloat(searchParams.get('longitude') || '0');
    const radius = parseFloat(searchParams.get('radius') || '10000'); // 10km radius

    if (!latitude || !longitude) {
      return NextResponse.json({ error: 'Latitude and longitude are required' }, { status: 400 });
    }

    await connectToDatabase();

    const mechanics = await User.find({
      role: 'mechanic',
      isAvailable: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          $maxDistance: radius,
        },
      },
    }).select('-password');

    return NextResponse.json(mechanics);
  } catch (error) {
    console.error('Error fetching nearby mechanics:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
