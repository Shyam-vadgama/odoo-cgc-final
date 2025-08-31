import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { ServiceRequest } from '@/models/ServiceRequest';
import { User } from '@/models/User';
import mongoose from 'mongoose';

/**
 * @description Get service requests for an admin (shop owner).
 * An admin can see any request that is currently pending AND any request
 * that has been assigned to their shop, regardless of status.
 */
export const GET = requireUser(async (req: NextRequest) => {
  try {
    await connectDB();

    // Authorization: Only admins can access this route
    if (req.user!.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Access is restricted to admins.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    const skip = (page - 1) * limit;

    // --- Start of Corrected Query Logic ---

    // Base condition: Admin sees requests assigned to them OR any pending request.
    const baseQuery = {
      $or: [
        { adminId: new mongoose.Types.ObjectId(req.user!.id) },
        { status: 'pending' },
      ],
    };

    // Build the final query using $and to correctly apply the status filter
    const queryConditions = [baseQuery];

    if (status && status !== 'all') {
      queryConditions.push({ status: status });
    }

    const finalQuery = { $and: queryConditions };

    // --- End of Corrected Query Logic ---

    const requests = await ServiceRequest.find(finalQuery)
      .populate('userId', 'name email phone')
      .populate('adminId', 'name shopName')
      .populate('mechanicId', 'name email phone profile.specialties')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(); // Use .lean() for faster read-only operations

    // Filter out requests where userId population failed (e.g., user was deleted)
    const validRequests = requests.filter(request => request.userId != null);

    const total = await ServiceRequest.countDocuments(finalQuery);

    // Get the admin's employees for assignment dropdowns
    const employees = await User.find({
      role: 'mechanic',
      shopId: new mongoose.Types.ObjectId(req.user!.id),
      isActive: true
    }).select('name email profile.specialties').lean();

    return NextResponse.json({
      requests: validRequests,
      employees,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching admin service requests:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred.' },
      { status: 500 }
    );
  }
});

/**
 * @description Allows an admin to claim a 'pending' service request for their shop.
 */
export const POST = requireUser(async (req: NextRequest) => {
  try {
    await connectDB();

    if (req.user!.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Only admins can assign service requests.' },
        { status: 403 }
      );
    }

    const { requestId, action } = await req.json();

    if (!requestId || !action) {
      return NextResponse.json(
        { error: 'Request ID and action are required.' },
        { status: 400 }
      );
    }

    if (action !== 'claim') {
        return NextResponse.json({ error: 'Invalid action provided.' }, { status: 400 });
    }

    const serviceRequest = await ServiceRequest.findById(requestId);
    
    if (!serviceRequest) {
      return NextResponse.json(
        { error: 'Service request not found.' },
        { status: 404 }
      );
    }

    // Admin claims the request for their shop
    if (serviceRequest.status !== 'pending') {
      return NextResponse.json(
        { error: 'This request is not pending and cannot be claimed.' },
        { status: 400 }
      );
    }

    serviceRequest.adminId = new mongoose.Types.ObjectId(req.user!.id);
    serviceRequest.status = 'admin-review'; // New status after claiming
    // timeline is an object (requested, assigned, started, completed, cancelled). No push here.
    
    await serviceRequest.save();

    // Repopulate to return the full object in the response
    await serviceRequest.populate([
      { path: 'userId', select: 'name email phone' },
      { path: 'adminId', select: 'name shopName' }
    ]);

    return NextResponse.json({
      message: 'Service request claimed successfully.',
      request: serviceRequest,
    });

  } catch (error) {
    console.error('Error claiming service request:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred.' },
      { status: 500 }
    );
  }
});

/**
 * @description Allows an admin to assign a claimed request to a specific mechanic in their shop.
 */
export const PUT = requireUser(async (req: NextRequest) => {
  try {
    await connectDB();

    if (req.user!.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Only admins can assign requests to employees.' },
        { status: 403 }
      );
    }

    const { requestId, mechanicId } = await req.json();

    if (!requestId || !mechanicId) {
      return NextResponse.json(
        { error: 'Request ID and Mechanic ID are required.' },
        { status: 400 }
      );
    }

    const serviceRequest = await ServiceRequest.findById(requestId);
    
    if (!serviceRequest) {
      return NextResponse.json(
        { error: 'Service request not found.' },
        { status: 404 }
      );
    }

    // Authorization: Ensure the request belongs to this admin's shop
    if (serviceRequest.adminId?.toString() !== req.user!.id) {
      return NextResponse.json(
        { error: 'Not authorized to assign this request.' },
        { status: 403 }
      );
    }

    // Validation: Ensure the mechanic is an active employee of this admin's shop
    const mechanic = await User.findOne({
      _id: mechanicId,
      role: 'mechanic',
      shopId: new mongoose.Types.ObjectId(req.user!.id),
      isActive: true
    });

    if (!mechanic) {
      return NextResponse.json(
        { error: 'Mechanic not found or is not an active employee of this shop.' },
        { status: 404 }
      );
    }

    // Assign the mechanic and update status
    serviceRequest.mechanicId = mechanicId;
    serviceRequest.status = 'assigned';
    // Set the assigned timestamp on the timeline object
    serviceRequest.timeline.assigned = new Date();
    
    await serviceRequest.save();

    // Repopulate all fields for a complete response
    await serviceRequest.populate([
      { path: 'userId', select: 'name email phone' },
      { path: 'adminId', select: 'name shopName' },
      { path: 'mechanicId', select: 'name email phone profile.specialties' }
    ]);

    return NextResponse.json({
      message: 'Service request assigned to employee successfully.',
      request: serviceRequest,
    });
  } catch (error) {
    console.error('Error assigning request to employee:', error);
    return NextResponse.json(
      { error: 'An internal server error occurred.' },
      { status: 500 }
    );
  }
});
