import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import { getToken } from 'next-auth/jwt';
import { notifyUser, broadcastToNearbyUsers } from '@/lib/socket-server';
import { isValidCoordinates } from '@/lib/location-utils';

export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req });
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();
    
    const { latitude, longitude, address, isOnline = true } = await req.json();

    // Validate coordinates
    if (!isValidCoordinates({ latitude, longitude })) {
      return NextResponse.json({ 
        error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180' 
      }, { status: 400 });
    }

    // Find and update user location
    const user = await User.findById(token.sub);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Update location
    user.location = {
      latitude,
      longitude,
      address: address || user.location?.address,
      isOnline,
      lastUpdated: new Date()
    };

    await user.save();

    // Broadcast location update via Socket.IO
    if (user.role === 'user') {
      // Notify nearby shops about user location
      broadcastToNearbyUsers(
        { latitude, longitude },
        5, // 5km radius for notifications
        'user:location:update',
        {
          userId: user._id,
          name: user.name,
          latitude,
          longitude,
          isOnline,
          timestamp: Date.now()
        }
      );
    } else if (user.role === 'mechanic') {
      // Notify shop admin about mechanic location
      if (user.shopId) {
        notifyUser(
          user.shopId.toString(),
          'mechanic:location:update',
          {
            mechanicId: user._id,
            name: user.name,
            latitude,
            longitude,
            isOnline,
            timestamp: Date.now()
          }
        );
      }
    } else if (user.role === 'admin') {
      // Notify nearby users about shop location
      broadcastToNearbyUsers(
        { latitude, longitude },
        5, // 5km radius for notifications
        'shop:location:update',
        {
          shopId: user._id,
          shopName: user.shopName,
          name: user.name,
          latitude,
          longitude,
          isOnline,
          timestamp: Date.now()
        }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Location updated successfully',
      data: {
        location: {
          latitude,
          longitude,
          address,
          isOnline,
          lastUpdated: user.location.lastUpdated
        }
      }
    });

  } catch (error) {
    console.error('Error updating location:', error);
    return NextResponse.json({
      error: 'Failed to update location',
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

    await connectDB();

    const user = await User.findById(token.sub).select('location name role');
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        location: user.location,
        name: user.name,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Error getting location:', error);
    return NextResponse.json({
      error: 'Failed to get location',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}