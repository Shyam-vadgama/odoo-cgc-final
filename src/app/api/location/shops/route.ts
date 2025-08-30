import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import { getToken } from 'next-auth/jwt';

export async function GET(req: NextRequest) {
  try {
    const token = await getToken({ req });
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(req.url);
    const includeOffline = searchParams.get('includeOffline') === 'true';
    const onlyWithEmployees = searchParams.get('onlyWithEmployees') === 'true';

    // Build query
    const query: any = {
      role: 'admin',
      isActive: true,
      'location.latitude': { $exists: true },
      'location.longitude': { $exists: true }
    };

    if (!includeOffline) {
      query['location.isOnline'] = true;
    }

    // Find all shops with location data
    const shops = await User.find(query)
      .select({
        name: 1,
        email: 1,
        phone: 1,
        shopName: 1,
        location: 1,
        'profile.rating': 1,
        'profile.completedJobs': 1,
        createdAt: 1
      })
      .sort({ 'profile.rating': -1, createdAt: -1 })
      .lean();

    // Get employee counts and details for each shop
    const shopsWithDetails = await Promise.all(
      shops.map(async (shop) => {
        const employees = await User.find({
          role: 'mechanic',
          shopId: shop._id,
          isActive: true
        }).select({
          name: 1,
          email: 1,
          location: 1,
          'profile.rating': 1,
          'profile.specialties': 1,
          'profile.yearsExperience': 1,
          'profile.completedJobs': 1
        }).lean();

        // Calculate shop statistics
        const totalEmployees = employees.length;
        const onlineEmployees = employees.filter(emp => emp.location?.isOnline).length;
        const averageEmployeeRating = totalEmployees > 0 
          ? employees.reduce((sum, emp) => sum + (emp.profile?.rating || 0), 0) / totalEmployees
          : 0;

        return {
          _id: shop._id,
          name: shop.name,
          email: shop.email,
          phone: shop.phone,
          shopName: shop.shopName,
          location: shop.location,
          profile: {
            rating: shop.profile?.rating || 0,
            completedJobs: shop.profile?.completedJobs || 0
          },
          statistics: {
            totalEmployees,
            onlineEmployees,
            averageEmployeeRating: Math.round(averageEmployeeRating * 100) / 100
          },
          employees: employees.map(emp => ({
            _id: emp._id,
            name: emp.name,
            email: emp.email,
            location: emp.location,
            profile: {
              rating: emp.profile?.rating || 0,
              specialties: emp.profile?.specialties || [],
              yearsExperience: emp.profile?.yearsExperience || 0,
              completedJobs: emp.profile?.completedJobs || 0
            }
          }))
        };
      })
    );

    // Filter shops with employees if requested
    const filteredShops = onlyWithEmployees 
      ? shopsWithDetails.filter(shop => shop.statistics.totalEmployees > 0)
      : shopsWithDetails;

    return NextResponse.json({
      success: true,
      data: {
        shops: filteredShops,
        totalShops: filteredShops.length,
        totalWithEmployees: shopsWithDetails.filter(shop => shop.statistics.totalEmployees > 0).length,
        filters: {
          includeOffline,
          onlyWithEmployees
        }
      }
    });

  } catch (error) {
    console.error('Error getting shops:', error);
    return NextResponse.json({
      error: 'Failed to get shops',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}

// Get specific shop details
export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req });
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const { shopId } = await req.json();

    if (!shopId) {
      return NextResponse.json({ 
        error: 'Shop ID is required' 
      }, { status: 400 });
    }

    // Find shop
    const shop = await User.findOne({
      _id: shopId,
      role: 'admin',
      isActive: true
    }).select({
      name: 1,
      email: 1,
      phone: 1,
      shopName: 1,
      location: 1,
      'profile.rating': 1,
      'profile.completedJobs': 1,
      createdAt: 1
    }).lean();

    if (!shop) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 });
    }

    // Get employees
    const employees = await User.find({
      role: 'mechanic',
      shopId: shop._id,
      isActive: true
    }).select({
      name: 1,
      email: 1,
      location: 1,
      'profile.rating': 1,
      'profile.specialties': 1,
      'profile.yearsExperience': 1,
      'profile.completedJobs': 1
    }).lean();

    // Calculate statistics
    const totalEmployees = employees.length;
    const onlineEmployees = employees.filter(emp => emp.location?.isOnline).length;
    const averageEmployeeRating = totalEmployees > 0 
      ? employees.reduce((sum, emp) => sum + (emp.profile?.rating || 0), 0) / totalEmployees
      : 0;

    return NextResponse.json({
      success: true,
      data: {
        shop: {
          ...shop,
          statistics: {
            totalEmployees,
            onlineEmployees,
            averageEmployeeRating: Math.round(averageEmployeeRating * 100) / 100
          },
          employees: employees.map(emp => ({
            _id: emp._id,
            name: emp.name,
            email: emp.email,
            location: emp.location,
            profile: {
              rating: emp.profile?.rating || 0,
              specialties: emp.profile?.specialties || [],
              yearsExperience: emp.profile?.yearsExperience || 0,
              completedJobs: emp.profile?.completedJobs || 0
            }
          }))
        }
      }
    });

  } catch (error) {
    console.error('Error getting shop details:', error);
    return NextResponse.json({
      error: 'Failed to get shop details',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}