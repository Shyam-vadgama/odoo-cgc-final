import { NextRequest, NextResponse } from 'next/server';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';

export const GET = requireUser(async (req) => {
  try {
    await connectDB();

    const user = await User.findById(req.user!.id).select('-password');
    
    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
        shopId: user.shopId,
        shopName: user.shopName,
        location: user.location,
        profile: user.profile,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});

export const PUT = requireUser(async (req) => {
  try {
    await connectDB();

    const body = await req.json();
    const { name, phone, profile } = body;

    const updateData: any = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (profile) updateData.profile = { ...profile };

    const user = await User.findByIdAndUpdate(
      req.user!.id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
        shopId: user.shopId,
        shopName: user.shopName,
        location: user.location,
        profile: user.profile,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });

  } catch (error) {
    console.error('Update user profile error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});

// PATCH: Update specific user fields (like selected mechanic)
export const PATCH = requireUser(async (req) => {
  try {
    await connectDB();

    const body = await req.json();
    const { selectedMechanicId, location, profile } = body;

    const updateData: any = {};
    
    // Handle selected mechanic
    if (selectedMechanicId !== undefined) {
      // Validate mechanic exists
      if (selectedMechanicId) {
        const mechanic = await User.findOne({
          _id: selectedMechanicId,
          role: { $in: ['mechanic', 'admin'] },
          isActive: true
        });
        
        if (!mechanic) {
          return NextResponse.json(
            { error: 'Selected mechanic not found or inactive' },
            { status: 400 }
          );
        }
      }
      
      updateData['profile.selectedMechanicId'] = selectedMechanicId;
    }
    
    // Handle location updates
    if (location) {
      updateData.location = {
        ...location,
        lastUpdated: new Date()
      };
    }
    
    // Handle profile updates
    if (profile) {
      Object.keys(profile).forEach(key => {
        updateData[`profile.${key}`] = profile[key];
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user!.id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'User data updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
        shopId: user.shopId,
        shopName: user.shopName,
        location: user.location,
        profile: user.profile,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      }
    });

  } catch (error) {
    console.error('Patch user profile error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});