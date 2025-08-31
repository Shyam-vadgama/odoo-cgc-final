require('dotenv').config({ path: '.env.local' });
import connectDB from '../mongodb';
import { User } from '@/models/User';

async function migrateMechanicLocations() {
  try {
    await connectDB();
    console.log('Connected to database.');

    const mechanics = await User.find({ role: 'mechanic' });
    console.log(`Found ${mechanics.length} mechanics to check.`);

    let updatedCount = 0;

    for (const mechanic of mechanics) {
      // Check if location exists and is in the old format (i.e., not a GeoJSON object)
      if (mechanic.location && mechanic.location.coordinates === undefined) {
        const oldLocation = mechanic.location as any;
        const latitude = oldLocation.latitude;
        const longitude = oldLocation.longitude;

        if (typeof latitude === 'number' && typeof longitude === 'number') {
          mechanic.location = {
            type: 'Point',
            coordinates: [longitude, latitude],
          };

          await mechanic.save();
          updatedCount++;
          console.log(`Updated location for mechanic: ${mechanic.name}`);
        } else {
          console.log(`Skipping mechanic ${mechanic.name} due to invalid old location data.`);
        }
      } else {
        console.log(`Skipping mechanic ${mechanic.name} - location is already in the correct format or does not exist.`);
      }
    }

    console.log(`
Migration complete!
${updatedCount} mechanic locations were updated.
${mechanics.length - updatedCount} mechanics were already up-to-date.
    `);

  } catch (error) {
    console.error('An error occurred during the migration:', error);
  } finally {
    process.exit(0);
  }
}

migrateMechanicLocations();
