"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSocketServer = getSocketServer;
exports.initializeSocket = initializeSocket;
exports.broadcastToNearbyUsers = broadcastToNearbyUsers;
exports.notifyUser = notifyUser;
exports.notifyShop = notifyShop;
exports.notifyServiceRequest = notifyServiceRequest;
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongodb_1 = __importDefault(require("./mongodb"));
const User_1 = require("@/models/User");
let io = null;
function getSocketServer() {
    return io;
}
function initializeSocket(server) {
    if (io) {
        return io;
    }
    io = new socket_io_1.Server(server, {
        cors: {
            origin: process.env.NODE_ENV === 'production'
                ? process.env.NEXTAUTH_URL
                : ['http://localhost:3000', 'http://127.0.0.1:3000'],
            methods: ['GET', 'POST'],
            credentials: true
        },
        transports: ['websocket', 'polling']
    });
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;
            if (!token) {
                return next(new Error('Authentication error: No token provided'));
            }
            const decoded = jsonwebtoken_1.default.verify(token, process.env.NEXTAUTH_SECRET);
            socket.data.user = decoded;
            next();
        }
        catch (error) {
            next(new Error('Authentication error: Invalid token'));
        }
    });
    io.on('connection', (socket) => {
        const user = socket.data.user;
        console.log(`User connected: ${user.name} (${user.role})`);
        // Join user-specific room
        socket.join(`user:${user.id}`);
        // Join role-specific room
        socket.join(`role:${user.role}`);
        // If admin, join shop room
        if (user.role === 'admin') {
            socket.join(`shop:${user.id}`);
        }
        // If mechanic, join shop room of their admin
        if (user.role === 'mechanic' && user.id) {
            // Note: In real implementation, you'd need to get the shopId from database
            socket.join(`shop:mechanic:${user.id}`);
        }
        // Handle location updates
        socket.on('location:update', async (data) => {
            try {
                if (data.userId !== user.id) {
                    socket.emit('error', { message: 'Unauthorized location update' });
                    return;
                }
                // Update user's location in database
                try {
                    await (0, mongodb_1.default)();
                    await User_1.User.findByIdAndUpdate(user.id, {
                        $set: {
                            'location.coordinates': [data.longitude, data.latitude],
                        }
                    });
                }
                catch (dbError) {
                    console.error('Failed to update location in database:', dbError);
                }
                // Broadcast location update to relevant rooms
                const locationData = {
                    userId: user.id,
                    name: user.name,
                    role: user.role,
                    latitude: data.latitude,
                    longitude: data.longitude,
                    timestamp: data.timestamp || Date.now()
                };
                if (user.role === 'user') {
                    // Broadcast to all mechanics and admins
                    socket.broadcast.to('role:mechanic').emit('user:location:update', locationData);
                    socket.broadcast.to('role:admin').emit('user:location:update', locationData);
                }
                else if (user.role === 'mechanic') {
                    // Broadcast to all users and other mechanics/admins
                    socket.broadcast.emit('mechanic:location:update', locationData);
                }
                else if (user.role === 'admin') {
                    // Broadcast to all users and mechanics
                    socket.broadcast.emit('shop:location:update', locationData);
                }
                console.log(`Location updated for ${user.name} (${user.role}): ${data.latitude}, ${data.longitude}`);
            }
            catch (error) {
                console.error('Error handling location update:', error);
                socket.emit('error', { message: 'Failed to update location' });
            }
        });
        // Handle service request updates
        socket.on('service-request:update', (data) => {
            try {
                // Broadcast to relevant parties (user, mechanic, admin)
                socket.broadcast.emit('service-request:status:update', data);
                console.log(`Service request updated: ${data.requestId} - ${data.status}`);
            }
            catch (error) {
                console.error('Error handling service request update:', error);
                socket.emit('error', { message: 'Failed to update service request' });
            }
        });
        // Handle mechanic assignment
        socket.on('mechanic:assign', (data) => {
            try {
                // Notify the assigned mechanic
                socket.to(`user:${data.mechanicId}`).emit('mechanic:assigned', {
                    requestId: data.requestId,
                    message: 'You have been assigned a new service request'
                });
                // Notify the user
                socket.to(`user:${data.userId}`).emit('service-request:mechanic:assigned', {
                    requestId: data.requestId,
                    mechanicId: data.mechanicId
                });
                console.log(`Mechanic ${data.mechanicId} assigned to request ${data.requestId}`);
            }
            catch (error) {
                console.error('Error handling mechanic assignment:', error);
                socket.emit('error', { message: 'Failed to assign mechanic' });
            }
        });
        // Handle real-time chat messages (for future implementation)
        socket.on('chat:message', (data) => {
            try {
                socket.to(`request:${data.requestId}`).emit('chat:new:message', {
                    userId: user.id,
                    userName: user.name,
                    message: data.message,
                    timestamp: data.timestamp
                });
            }
            catch (error) {
                console.error('Error handling chat message:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });
        // Handle joining service request room
        socket.on('join:service-request', (requestId) => {
            socket.join(`request:${requestId}`);
            console.log(`User ${user.name} joined request room: ${requestId}`);
        });
        // Handle leaving service request room
        socket.on('leave:service-request', (requestId) => {
            socket.leave(`request:${requestId}`);
            console.log(`User ${user.name} left request room: ${requestId}`);
        });
        // Handle disconnect
        socket.on('disconnect', (reason) => {
            console.log(`User disconnected: ${user.name} (${reason})`);
            // Broadcast offline status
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
            }
        });
    });
    console.log('Socket.IO server initialized');
    return io;
}
function broadcastToNearbyUsers(location, radius, event, data) {
    if (!io)
        return;
    // In a production app, you'd query the database for users within radius
    // For now, broadcast to all connected users
    io.emit(event, Object.assign(Object.assign({}, data), { location, radius }));
}
function notifyUser(userId, event, data) {
    if (!io)
        return;
    io.to(`user:${userId}`).emit(event, data);
}
function notifyShop(shopId, event, data) {
    if (!io)
        return;
    io.to(`shop:${shopId}`).emit(event, data);
}
function notifyServiceRequest(requestId, event, data) {
    if (!io)
        return;
    io.to(`request:${requestId}`).emit(event, data);
}
const httpServer = (0, http_1.createServer)((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Socket server is running.');
});
initializeSocket(httpServer);
const PORT = process.env.SOCKET_PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Socket server listening on port: ${PORT}`);
});
