import { NextRequest, NextResponse } from 'next/server';
import { Server as NetServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';

// Store the Socket.IO server instance
let io: SocketIOServer | undefined;

// Initialize Socket.IO server
function initSocket(httpServer: NetServer) {
  if (io) return io;

  io = new SocketIOServer(httpServer, {
    path: '/api/socket/io',
    cors: {
      origin: process.env.NODE_ENV === 'production' 
        ? process.env.NEXTAUTH_URL 
        : ['http://localhost:3000', 'http://127.0.0.1:3000'],
      methods: ['GET', 'POST'],
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      // For development, we'll use user ID directly
      // In production, you should verify JWT tokens properly
      socket.data.user = { id: token, name: 'User' + token.slice(-4), role: 'user' };
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  // Store connected users
  const connectedUsers = new Map();

  io.on('connection', (socket) => {
    const user = socket.data.user;
    console.log(`User connected: ${user.name} (${user.role})`);

    // Store user connection
    connectedUsers.set(user.id, {
      socketId: socket.id,
      userId: user.id,
      name: user.name,
      role: user.role,
      location: null,
      isOnline: true,
      lastSeen: new Date()
    });

    // Join user-specific room
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);

    // Handle location updates
    socket.on('location:update', async (data) => {
      try {
        if (data.userId !== user.id) {
          socket.emit('error', { message: 'Unauthorized location update' });
          return;
        }

        // Update user location in memory
        const userConnection = connectedUsers.get(user.id);
        if (userConnection) {
          userConnection.location = {
            latitude: data.latitude,
            longitude: data.longitude
          };
          userConnection.lastSeen = new Date();
        }

        // Broadcast location update to nearby users
        const userLocation = { latitude: data.latitude, longitude: data.longitude };
        const radiusKm = 10; // 10km notification radius

        connectedUsers.forEach((connectedUser, userId) => {
          if (userId !== user.id && connectedUser.location) {
            const distance = calculateDistance(userLocation, connectedUser.location);
            if (distance <= radiusKm) {
              io?.to(`user:${userId}`).emit('nearby:user:location:update', {
                userId: user.id,
                name: user.name,
                role: user.role,
                latitude: data.latitude,
                longitude: data.longitude,
                distance: Math.round(distance * 100) / 100,
                timestamp: data.timestamp
              });
            }
          }
        });

        console.log(`Location updated for ${user.name}: ${data.latitude}, ${data.longitude}`);
      } catch (error) {
        console.error('Error handling location update:', error);
        socket.emit('error', { message: 'Failed to update location' });
      }
    });

    // Handle service request updates
    socket.on('service-request:update', (data) => {
      socket.broadcast.emit('service-request:status:update', data);
    });

    // Handle mechanic assignment
    socket.on('mechanic:assign', (data) => {
      socket.to(`user:${data.mechanicId}`).emit('mechanic:assigned', {
        requestId: data.requestId,
        message: 'You have been assigned a new service request'
      });

      socket.to(`user:${data.userId}`).emit('service-request:mechanic:assigned', {
        requestId: data.requestId,
        mechanicId: data.mechanicId
      });
    });

    // Handle joining service request room
    socket.on('join:service-request', (requestId) => {
      socket.join(`request:${requestId}`);
    });

    // Handle leaving service request room
    socket.on('leave:service-request', (requestId) => {
      socket.leave(`request:${requestId}`);
    });

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      console.log(`User disconnected: ${user.name} (${reason})`);
      connectedUsers.delete(user.id);
      
      if (user.role === 'mechanic' || user.role === 'admin') {
        socket.broadcast.emit('user:offline', {
          userId: user.id,
          name: user.name,
          role: user.role,
          timestamp: Date.now()
        });
      }
    });

    // Send initial connection success
    socket.emit('connected', {
      message: 'Connected to real-time service',
      user: {
        id: user.id,
        name: user.name,
        role: user.role
      },
      onlineUsers: Array.from(connectedUsers.values()).length
    });
  });

  return io;
}

// Helper function to calculate distance
function calculateDistance(coord1: any, coord2: any) {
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

function toRadians(degrees: number) {
  return degrees * (Math.PI / 180);
}

export async function GET(req: NextRequest) {
  try {
    // For Next.js API routes, we need to handle Socket.IO differently
    // This endpoint provides socket status information
    return NextResponse.json({ 
      message: 'Socket.IO endpoint ready',
      path: '/api/socket/io',
      status: 'available'
    });
  } catch (error) {
    console.error('Socket.IO GET error:', error);
    return NextResponse.json({ 
      error: 'Socket.IO initialization failed' 
    }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    
    // Handle Socket.IO server initialization if needed
    if (body.action === 'init') {
      return NextResponse.json({ 
        message: 'Socket.IO server initialization requested',
        status: 'processing'
      });
    }
    
    return NextResponse.json({ 
      message: 'Socket.IO endpoint ready for connections',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Socket.IO POST error:', error);
    return NextResponse.json({ 
      error: 'Failed to process Socket.IO request' 
    }, { status: 500 });
  }
}