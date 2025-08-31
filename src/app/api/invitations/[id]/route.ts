import { NextRequest, NextResponse } from 'next/server';
import { requireUser, AuthenticatedRequest } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { ServiceInvitation } from '@/models/ServiceInvitation';
import { ServiceRequest } from '@/models/ServiceRequest';
import { User } from '@/models/User';

// Handle invitation response (accept/reject)
export const PUT = requireUser(async (req) => {
  try {
    await connectDB();

    const user = req.user!;
    const url = new URL(req.url);
    const invitationId = url.pathname.split('/').pop(); // Extract ID from URL
    const body = await req.json();
    const { action, response } = body; // action: 'accept' | 'reject'

    // Only mechanics/admins can respond to invitations
    if (user.role !== 'admin' && user.role !== 'mechanic') {
      return NextResponse.json(
        { error: 'Only mechanics can respond to invitations' },
        { status: 403 }
      );
    }

    // Find the invitation
    const invitation = await ServiceInvitation.findOne({
      _id: invitationId,
      mechanicId: user.id,
      status: 'pending'
    }).populate('userId', 'name email phone');

    if (!invitation) {
      return NextResponse.json(
        { error: 'Invitation not found or already responded to' },
        { status: 404 }
      );
    }

    // Check if invitation has expired
    if (new Date() > invitation.timeline.expiresAt) {
      invitation.status = 'expired';
      await invitation.save();
      return NextResponse.json(
        { error: 'Invitation has expired' },
        { status: 410 }
      );
    }

    const now = new Date();

    if (action === 'accept') {
      // Accept the invitation  
      invitation.status = 'accepted';
      invitation.timeline.acceptedAt = now;
      invitation.timeline.respondedAt = now;
      invitation.response = {
        ...response,
        respondedAt: now
      };

      // Create a service request automatically
      const serviceRequest = new ServiceRequest({
        userId: invitation.userId._id,
        adminId: user.id,
        service: {
          type: invitation.serviceDetails.type,
          description: invitation.serviceDetails.description,
          urgency: invitation.serviceDetails.urgency
        },
        vehicle: response.vehicleInfo || {
          make: 'Unknown',
          model: 'Unknown',
          year: new Date().getFullYear(),
          color: 'Unknown',
          licensePlate: 'Unknown'
        },
        location: invitation.serviceDetails.location,
        status: 'assigned',
        timeline: {
          requested: invitation.timeline.sentAt,
          assigned: now
        },
        pricing: {
          baseFee: response.estimatedCost || 0,
          serviceFee: Math.round((response.estimatedCost || 0) * 0.1),
          additionalCharges: 0,
          total: Math.round((response.estimatedCost || 0) * 1.1),
          currency: 'USD'
        },
        smartSuggestion: {
          algorithm: 'invitation_based',
          userLocation: {
            latitude: invitation.serviceDetails.location.latitude,
            longitude: invitation.serviceDetails.location.longitude
          },
          suggestion: {
            status: 'success',
            bestMatchDistance: invitation.metadata.distance,
            totalProvidersFound: 1,
            nearbyProvidersCount: 1,
            extendedProvidersCount: 0
          },
          assignedProvider: {
            id: user.id,
            name: user.name,
            distance: invitation.metadata.distance,
            rating: 0, // Default rating
            responseTime: response.estimatedArrival || 30
          }
        }
      });

      await serviceRequest.save();
      invitation.serviceRequestId = serviceRequest._id;

    } else if (action === 'reject') {
      // Reject the invitation
      invitation.status = 'rejected';
      invitation.timeline.rejectedAt = now;
      invitation.timeline.respondedAt = now;
      invitation.response = {
        message: response.message || 'Service unavailable',
        respondedAt: now
      };
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Use "accept" or "reject"' },
        { status: 400 }
      );
    }

    await invitation.save();

    return NextResponse.json({
      success: true,
      message: action === 'accept' 
        ? 'Invitation accepted. Service request created.' 
        : 'Invitation rejected.',
      invitation: {
        id: invitation._id,
        status: invitation.status,
        response: invitation.response,
        serviceRequestId: invitation.serviceRequestId
      },
      ...(action === 'reject' && {
        fallbackSuggestion: {
          message: 'The user will be notified and can select another mechanic.',
          fallbackOptionsAvailable: invitation.metadata.fallbackOptions?.length || 0
        }
      })
    });

  } catch (error) {
    console.error('Invitation response error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});

// Cancel invitation (by user)
export const DELETE = requireUser(async (req) => {
  try {
    await connectDB();

    const user = req.user!;
    const url = new URL(req.url);
    const invitationId = url.pathname.split('/').pop(); // Extract ID from URL

    // Find the invitation
    const invitation = await ServiceInvitation.findOne({
      _id: invitationId,
      userId: user.id,
      status: 'pending'
    });

    if (!invitation) {
      return NextResponse.json(
        { error: 'Invitation not found or cannot be cancelled' },
        { status: 404 }
      );
    }

    invitation.status = 'cancelled';
    await invitation.save();

    return NextResponse.json({
      success: true,
      message: 'Invitation cancelled successfully'
    });

  } catch (error) {
    console.error('Cancel invitation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
});