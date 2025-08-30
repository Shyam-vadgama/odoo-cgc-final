import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';
import { validateRole } from '@/lib/auth-middleware';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const { email, password, name, phone, role = 'user', shopName, latitude, longitude, address } = body;

    // Only allow user and admin registration via public signup
    // Mechanics must be created by admins through employee management
    if (role === 'mechanic') {
      return NextResponse.json(
        { error: 'Mechanic accounts can only be created by shop owners. Please contact a shop owner to create your account.' },
        { status: 403 }
      );
    }

    // Validation
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Email, password, and name are required' },
        { status: 400 }
      );
    }

    if (!validateRole(role)) {
      return NextResponse.json(
        { error: 'Invalid role specified' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 409 }
      );
    }

    // Create user
    const userData: any = {
      email: email.toLowerCase(),
      password,
      name,
      phone,
      role,
      isActive: true,
    };

    // For admin users, require shop name and location
    if (role === 'admin') {
      if (!shopName || !shopName.trim()) {
        return NextResponse.json(
          { error: 'Shop name is required for admin accounts' },
          { status: 400 }
        );
      }
      
      // Validate location coordinates for admin
      if (typeof latitude !== 'number' || typeof longitude !== 'number') {
        return NextResponse.json(
          { error: 'Valid latitude and longitude coordinates are required for shop location' },
          { status: 400 }
        );
      }
      
      if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        return NextResponse.json(
          { error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180' },
          { status: 400 }
        );
      }
      
      userData.shopName = shopName.trim();
      userData.location = {
        latitude,
        longitude,
        address: address || '',
        isOnline: false,
        lastUpdated: new Date()
      };
    }

    const user = new User(userData);
    await user.save();

    // Return user without password
    const { password: _, ...userResponse } = user.toJSON();

    return NextResponse.json(
      {
        message: 'User created successfully',
        user: userResponse,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Registration error:', error);
    
    if (error.code === 11000) {
      return NextResponse.json(
        { error: 'User with this email already exists' },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}