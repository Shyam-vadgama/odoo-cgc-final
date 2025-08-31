import { NextResponse } from 'next/server';
import { requireUser, AuthenticatedRequest } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';

const MAX_DISTANCE_METERS = 20000; // 20km

export const GET = requireUser(async (req: AuthenticatedRequest) => {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const latitude = parseFloat(searchParams.get('latitude') || '');
    const longitude = parseFloat(searchParams.get('longitude') || '');

    if (isNaN(latitude) || isNaN(longitude)) {
      console.log('[API-DEBUG] Invalid coordinates received.');
      return NextResponse.json({ error: 'Invalid latitude or longitude provided.' }, { status: 400 });
    }

    console.log(`[API-DEBUG] Searching for mechanics near: (lat: ${latitude}, lon: ${longitude})`);

    const query = {
      role: 'mechanic',
      isActive: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          $maxDistance: MAX_DISTANCE_METERS,
        },
      },
    };

    console.log('[API-DEBUG] MongoDB Query:', JSON.stringify(query, null, 2));

    const mechanics = await User.find(query).select('_id name location profile shopName');

    console.log(`[API-DEBUG] Found ${mechanics.length} mechanics.`);

    return NextResponse.json(mechanics);

  } catch (error) {
    console.error('Error fetching nearby mechanics:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
});
