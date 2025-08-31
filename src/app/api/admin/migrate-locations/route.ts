import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { User } from '@/models/User';
import { requireAdmin } from '@/lib/auth-middleware';

// This is a temporary endpoint to migrate data. It should be removed after use.
export const GET = requireAdmin(async (req) => {
  try {
    await connectDB();
    console.log('Database connected for migration.');

    const mechanics = await User.find({ role: 'mechanic' });
    let updatedCount = 0;

    for (const mechanic of mechanics) {
      if (mechanic.location && (mechanic.location as any).latitude) {
        const oldLocation = mechanic.location as any;
        mechanic.location = {
          type: 'Point',
          coordinates: [oldLocation.longitude, oldLocation.latitude],
        };
        await mechanic.save();
        updatedCount++;
      }
    }

    const message = `Migration complete. ${updatedCount} of ${mechanics.length} mechanic locations were updated.`;
    console.log(message);
    return NextResponse.json({ message });

  } catch (error) {
    console.error('An error occurred during the migration:', error);
    return NextResponse.json({ error: 'Migration failed.' }, { status: 500 });
  }
});
