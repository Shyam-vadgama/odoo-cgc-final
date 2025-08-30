import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { ServiceInvitation } from '@/models/ServiceInvitation';
import { User } from '@/models/User';

// Send invitation to next nearest mechanic (fallback)
export const POST = requireUser(async (req) => {
  try {
    await connectDB();

    const body = await req.json();
    const { originalInvitationId, selectedMechanicId } = body;

    // Only users can send fallback invitations
    if (req.user!.role !== 'user') {
      return NextResponse.json(
        { error: 'Only users can send fallback invitations' },
        { status: 403 }
      );
    }

    // Find the original invitation
    const originalInvitation = await ServiceInvitation.findOne({
      _id: originalInvitationId,
      userId: req.user!.id,
      status: { $in: ['rejected', 'expired'] }
    });

    if (!originalInvitation) {
      return NextResponse.json(
        { error: 'Original invitation not found or still pending' },
        { status: 404 }
      );
    }

    // Check if user has pending invitations
    const existingPending = await ServiceInvitation.findOne({
      userId: req.user!.id,
      status: 'pending',
      'timeline.expiresAt': { $gt: new Date() }
    });

    if (existingPending) {
      return NextResponse.json(
        { error: 'You have a pending invitation. Please wait for response.' },
        { status: 409 }
      );
    }

    let targetMechanicId;
    let mechanicRank;

    if (selectedMechanicId) {
      // User manually selected a specific mechanic
      if (!originalInvitation.metadata.fallbackOptions?.includes(selectedMechanicId)) {
        return NextResponse.json(
          { error: 'Selected mechanic is not in the available options' },
          { status: 400 }
        );
      }
      targetMechanicId = selectedMechanicId;
      mechanicRank = originalInvitation.metadata.fallbackOptions.indexOf(selectedMechanicId) + 2;
    } else {
      // Auto-select next nearest mechanic
      if (!originalInvitation.metadata.fallbackOptions?.length) {
        return NextResponse.json(
          { error: 'No fallback mechanics available' },
          { status: 404 }
        );
      }
      targetMechanicId = originalInvitation.metadata.fallbackOptions[0];
      mechanicRank = 2; // Second choice
    }

    // Get mechanic details
    const mechanic = await User.findById(targetMechanicId);
    if (!mechanic || !mechanic.isActive) {
      return NextResponse.json(
        { error: 'Selected mechanic is no longer available' },
        { status: 404 }
      );
    }

    // Calculate distance to new mechanic
    const userLocation = {
      latitude: originalInvitation.serviceDetails.location.latitude,
      longitude: originalInvitation.serviceDetails.location.longitude
    };

    const mechanicLocation = {
      latitude: mechanic.location.latitude,
      longitude: mechanic.location.longitude
    };

    const distance = calculateDistance(userLocation, mechanicLocation);

    // Create new fallback invitation
    const remainingFallbacks = originalInvitation.metadata.fallbackOptions
      .filter(id => id.toString() !== targetMechanicId.toString());

    const newInvitation = new ServiceInvitation({
      userId: req.user!.id,
      mechanicId: targetMechanicId,
      serviceDetails: originalInvitation.serviceDetails,
      metadata: {
        distance: Math.round(distance * 100) / 100,
        mechanicRank,
        fallbackOptions: remainingFallbacks
      }
    });

    await newInvitation.save();
    await newInvitation.populate('mechanicId', 'name email shopName phone location profile');

    return NextResponse.json({
      success: true,
      message: `Fallback invitation sent to ${mechanic.shopName || mechanic.name}`,
      invitation: {
        id: newInvitation._id,
        mechanicName: newInvitation.mechanicId.shopName || newInvitation.mechanicId.name,
        distance: newInvitation.metadata.distance,
        mechanicRank: newInvitation.metadata.mechanicRank,
        status: newInvitation.status,
        expiresAt: newInvitation.timeline.expiresAt,
        remainingFallbacks: remainingFallbacks.length
      },
      originalInvitation: {
        id: originalInvitation._id,
        status: originalInvitation.status,
        mechanicName: originalInvitation.mechanicId?.shopName || 'Previous mechanic'
      }
    }, { status: 201 });

  } catch (error) {
    console.error('Fallback invitation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});

function calculateDistance(coord1: { latitude: number; longitude: number }, coord2: { latitude: number; longitude: number }): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(coord2.latitude - coord1.latitude);
  const dLon = toRadians(coord2.longitude - coord1.longitude);
  
  const lat1 = toRadians(coord1.latitude);
  const lat2 = toRadians(coord2.latitude);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}