import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { ServiceInvitation } from '@/models/ServiceInvitation';
import { User } from '@/models/User';
import { suggestBestService, calculateDistance } from '@/lib/location-utils';

// Send invitation to nearest mechanic
export const POST = requireUser(async (req) => {
  try {
    await connectDB();

    // Only users can send invitations
    if (req.user!.role !== 'user') {
      return NextResponse.json(
        { error: 'Only users can send service invitations' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      mechanicId, // Allow direct mechanic selection
      serviceDetails,
      vehicleDetails, // Add vehicle details support
      userLocation,
      preferredRadius = 2,
      maxRadius = 10
    } = body;

    // Validation
    if (!serviceDetails?.type || !serviceDetails?.description || !userLocation) {
      return NextResponse.json(
        { error: 'Service details and user location are required' },
        { status: 400 }
      );
    }

    let selectedMechanic;
    let allProviders = [];

    if (mechanicId) {
      // Direct mechanic selection
      selectedMechanic = await User.findOne({
        _id: mechanicId,
        role: { $in: ['admin', 'mechanic'] },
        'location.latitude': { $exists: true, $ne: null },
        'location.longitude': { $exists: true, $ne: null },
        isActive: true
      });

      if (!selectedMechanic) {
        return NextResponse.json(
          { error: 'Selected mechanic not found or unavailable' },
          { status: 404 }
        );
      }

      // Calculate distance to selected mechanic
      selectedMechanic.distance = calculateDistance(
        { latitude: userLocation.latitude, longitude: userLocation.longitude },
        { latitude: selectedMechanic.location.latitude, longitude: selectedMechanic.location.longitude }
      );

      // Get other mechanics for fallback
      const availableMechanics = await User.find({
        _id: { $ne: mechanicId },
        role: { $in: ['admin', 'mechanic'] },
        'location.latitude': { $exists: true, $ne: null },
        'location.longitude': { $exists: true, $ne: null },
        isActive: true
      })
      .populate('employees', 'name email profile location')
      .lean();

      // Calculate distances for fallback options
      allProviders = availableMechanics.map(m => ({
        ...m,
        distance: calculateDistance(
          { latitude: userLocation.latitude, longitude: userLocation.longitude },
          { latitude: m.location.latitude, longitude: m.location.longitude }
        )
      })).filter(m => m.distance <= maxRadius)
        .sort((a, b) => a.distance - b.distance);

    } else {
      // Auto-select nearest mechanic using smart suggestion
      // First get all available mechanics
      const availableMechanics = await User.find({
        role: { $in: ['admin', 'mechanic'] },
        'location.latitude': { $exists: true, $ne: null },
        'location.longitude': { $exists: true, $ne: null },
        isActive: true
      })
      .populate('employees', 'name email profile location')
      .lean();

      if (availableMechanics.length === 0) {
        return NextResponse.json(
          { error: 'No available mechanics found' },
          { status: 404 }
        );
      }

      const bestService = suggestBestService(
        userLocation,
        availableMechanics,
        {
          preferredRadius,
          maxRadius
        }
      );

      if (bestService.status === 'no_service' || !bestService.bestMatch) {
        return NextResponse.json(
          { error: 'No available mechanics found in your area' },
          { status: 404 }
        );
      }

      selectedMechanic = await User.findById(bestService.bestMatch._id);
      if (!selectedMechanic) {
        return NextResponse.json(
          { error: 'Selected mechanic not found' },
          { status: 404 }
        );
      }

      selectedMechanic.distance = bestService.bestMatch.distance;
      allProviders = [...bestService.nearbyProviders, ...bestService.extendedProviders];
    }

    // Check if user has pending invitations (prevent spam)
    const existingPending = await ServiceInvitation.findOne({
      userId: req.user!.id,
      mechanicId: selectedMechanic._id,
      status: 'pending',
      'timeline.expiresAt': { $gt: new Date() }
    });

    if (existingPending) {
      return NextResponse.json(
        { error: 'You have a pending invitation with this mechanic. Please wait for response or cancel it first.' },
        { status: 409 }
      );
    }

    // Create priority-ordered fallback list
    const fallbackOptions = allProviders
      .filter(p => p._id?.toString() !== selectedMechanic._id.toString())
      .slice(0, 5) // Top 5 alternatives
      .map(p => p._id);

    // Create invitation
    const invitation = new ServiceInvitation({
      userId: req.user!.id,
      mechanicId: selectedMechanic._id,
      serviceDetails: {
        ...serviceDetails,
        location: {
          ...serviceDetails.location,
          latitude: userLocation.latitude,
          longitude: userLocation.longitude
        }
      },
      vehicleDetails: vehicleDetails || {
        make: 'Unknown',
        model: 'Unknown',
        year: new Date().getFullYear(),
        color: 'Unknown',
        licensePlate: 'Unknown'
      },
      metadata: {
        distance: selectedMechanic.distance,
        mechanicRank: mechanicId ? 1 : 1, // User selected or auto-selected
        fallbackOptions
      }
    });

    await invitation.save();

    // Populate mechanic details
    await invitation.populate('mechanicId', 'name email shopName phone location profile');

    return NextResponse.json({
      success: true,
      message: `Invitation sent to ${mechanicId ? 'selected' : 'nearest'} mechanic: ${selectedMechanic.shopName || selectedMechanic.name}`,
      invitation: {
        id: invitation._id,
        mechanicName: invitation.mechanicId.shopName || invitation.mechanicId.name,
        distance: invitation.metadata.distance,
        status: invitation.status,
        expiresAt: invitation.timeline.expiresAt,
        fallbackCount: fallbackOptions.length
      },
      fallbackOptions: allProviders.slice(1, 4).map(p => ({
        id: p._id,
        name: (p as any).shopName || (p as any).name,
        distance: p.distance,
        rating: (p as any).profile?.rating || 0
      }))
    }, { status: 201 });

  } catch (error) {
    console.error('Send invitation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});

// Get user's invitations
export const GET = requireUser(async (req) => {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    let query: any = {};

    if (req.user!.role === 'user') {
      query.userId = req.user!.id;
    } else if (req.user!.role === 'mechanic') {
      query.mechanicId = req.user!.id;
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    const invitations = await ServiceInvitation.find(query)
      .populate('userId', 'name email phone')
      .populate('mechanicId', 'name email shopName phone location profile')
      .sort({ createdAt: -1 })
      .limit(20);

    return NextResponse.json({
      success: true,
      invitations: invitations.map(inv => ({
        id: inv._id,
        status: inv.status,
        serviceType: inv.serviceDetails.type,
        description: inv.serviceDetails.description,
        urgency: inv.serviceDetails.urgency,
        distance: inv.metadata.distance,
        mechanicRank: inv.metadata.mechanicRank,
        timeline: inv.timeline,
        user: inv.userId,
        mechanic: inv.mechanicId,
        response: inv.response
      }))
    });

  } catch (error) {
    console.error('Get invitations error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});