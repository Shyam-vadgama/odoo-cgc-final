import { NextResponse } from 'next/server';
import { requireUser, AuthenticatedRequest } from '@/lib/auth-middleware';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';

export const POST = requireUser(async (req: AuthenticatedRequest) => {
  try {
    await connectDB();

    const { mechanicId } = await req.json();

    if (!mechanicId) {
      return NextResponse.json({ error: 'Mechanic ID is required.' }, { status: 400 });
    }

    // Ensure the selected ID is a valid mechanic
    const mechanic = await User.findOne({ _id: mechanicId, role: 'mechanic', isActive: true });
    if (!mechanic) {
      return NextResponse.json({ error: 'Selected mechanic is not valid or not found.' }, { status: 404 });
    }

    // Update the user's profile with the selected mechanic's ID
    await User.updateOne(
      { _id: req.user!.id },
      { $set: { 'profile.selectedMechanicId': mechanicId } }
    );

    return NextResponse.json({ success: true, message: 'Mechanic selected successfully.' });

  } catch (error) {
    console.error('Error selecting mechanic:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
});
