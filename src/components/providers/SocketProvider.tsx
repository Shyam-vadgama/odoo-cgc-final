'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useSession } from 'next-auth/react';

interface LocationUpdate {
  userId: string;
  name: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  role?: string;
}

interface ServiceRequestUpdate {
  requestId: string;
  status: string;
  mechanicLocation?: {
    latitude: number;
    longitude: number;
  };
  estimatedArrival?: number;
}

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  onlineUsers: LocationUpdate[];
  
  // Location functions
  updateLocation: (latitude: number, longitude: number) => void;
  subscribeToLocationUpdates: (callback: (update: LocationUpdate) => void) => void;
  unsubscribeFromLocationUpdates: (callback: (update: LocationUpdate) => void) => void;
  
  // Service request functions
  updateServiceRequest: (update: ServiceRequestUpdate) => void;
  joinServiceRequestRoom: (requestId: string) => void;
  leaveServiceRequestRoom: (requestId: string) => void;
  subscribeToServiceRequestUpdates: (callback: (update: ServiceRequestUpdate) => void) => void;
  unsubscribeFromServiceRequestUpdates: (callback: (update: ServiceRequestUpdate) => void) => void;
  
  // Mechanic assignment
  assignMechanic: (requestId: string, mechanicId: string, userId: string) => void;
  subscribeToMechanicAssignments: (callback: (assignment: any) => void) => void;
  unsubscribeFromMechanicAssignments: (callback: (assignment: any) => void) => void;
  
  // Chat functions (for future implementation)
  sendMessage: (requestId: string, message: string) => void;
  subscribeToMessages: (callback: (message: any) => void) => void;
  unsubscribeFromMessages: (callback: (message: any) => void) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function useSocket() {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}

interface SocketProviderProps {
  children: React.ReactNode;
}

export function SocketProvider({ children }: SocketProviderProps) {
  const { data: session } = useSession();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<LocationUpdate[]>([]);

  // Callback registries
  const [locationCallbacks] = useState<Set<(update: LocationUpdate) => void>>(new Set());
  const [serviceRequestCallbacks] = useState<Set<(update: ServiceRequestUpdate) => void>>(new Set());
  const [mechanicAssignmentCallbacks] = useState<Set<(assignment: any) => void>>(new Set());
  const [messageCallbacks] = useState<Set<(message: any) => void>>(new Set());

  // Initialize socket connection
  useEffect(() => {
    if (!session?.user?.id) {
      return;
    }

    const newSocket = io(process.env.NODE_ENV === 'production' 
      ? process.env.NEXT_PUBLIC_APP_URL || '' 
      : 'http://localhost:3000', {
      path: '/api/socket/io',
      auth: {
        token: session.user.id // Use user ID for auth
      },
      transports: ['polling', 'websocket'], // Start with polling for better compatibility
      timeout: 20000,
      autoConnect: true
    });

    // Connection events
    newSocket.on('connect', () => {
      console.log('Connected to Socket.IO server');
      setIsConnected(true);
    });

    newSocket.on('disconnect', (reason) => {
      console.log('Disconnected from Socket.IO server:', reason);
      setIsConnected(false);
    });

    newSocket.on('connect_error', (error) => {
      console.warn('Socket.IO connection error:', error.message);
      setIsConnected(false);
      // Socket.IO will automatically try to reconnect
    });

    newSocket.on('connected', (data) => {
      console.log('Socket connection confirmed:', data);
    });

    // Location update events
    newSocket.on('user:location:update', (update: LocationUpdate) => {
      console.log('User location update received:', update);
      
      // Update online users list
      setOnlineUsers(prev => {
        const filtered = prev.filter(user => user.userId !== update.userId);
        return [...filtered, update];
      });

      // Notify all subscribed callbacks
      locationCallbacks.forEach(callback => callback(update));
    });

    newSocket.on('mechanic:location:update', (update: LocationUpdate) => {
      console.log('Mechanic location update received:', update);
      
      setOnlineUsers(prev => {
        const filtered = prev.filter(user => user.userId !== update.userId);
        return [...filtered, { ...update, role: 'mechanic' }];
      });

      locationCallbacks.forEach(callback => callback({ ...update, role: 'mechanic' }));
    });

    newSocket.on('shop:location:update', (update: LocationUpdate) => {
      console.log('Shop location update received:', update);
      
      setOnlineUsers(prev => {
        const filtered = prev.filter(user => user.userId !== update.userId);
        return [...filtered, { ...update, role: 'admin' }];
      });

      locationCallbacks.forEach(callback => callback({ ...update, role: 'admin' }));
    });

    // Service request events
    newSocket.on('service-request:status:update', (update: ServiceRequestUpdate) => {
      console.log('Service request update received:', update);
      serviceRequestCallbacks.forEach(callback => callback(update));
    });

    newSocket.on('mechanic:assigned', (assignment) => {
      console.log('Mechanic assignment received:', assignment);
      mechanicAssignmentCallbacks.forEach(callback => callback(assignment));
    });

    newSocket.on('service-request:mechanic:assigned', (assignment) => {
      console.log('Service request mechanic assigned:', assignment);
      mechanicAssignmentCallbacks.forEach(callback => callback(assignment));
    });

    // Chat events
    newSocket.on('chat:new:message', (message) => {
      console.log('New chat message received:', message);
      messageCallbacks.forEach(callback => callback(message));
    });

    // User offline events
    newSocket.on('user:offline', (data) => {
      console.log('User went offline:', data);
      setOnlineUsers(prev => prev.filter(user => user.userId !== data.userId));
    });

    // Error handling
    newSocket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    setSocket(newSocket);

    // Cleanup on unmount
    return () => {
      console.log('Cleaning up socket connection');
      newSocket.close();
      setSocket(null);
      setIsConnected(false);
      setOnlineUsers([]);
    };
  }, [session?.user?.id]);

  // Location functions
  const updateLocation = useCallback((latitude: number, longitude: number) => {
    if (socket && isConnected) {
      socket.emit('location:update', {
        userId: session?.user?.id,
        latitude,
        longitude,
        timestamp: Date.now()
      });
    }
  }, [socket, isConnected, session?.user?.id]);

  const subscribeToLocationUpdates = useCallback((callback: (update: LocationUpdate) => void) => {
    locationCallbacks.add(callback);
  }, [locationCallbacks]);

  const unsubscribeFromLocationUpdates = useCallback((callback: (update: LocationUpdate) => void) => {
    locationCallbacks.delete(callback);
  }, [locationCallbacks]);

  // Service request functions
  const updateServiceRequest = useCallback((update: ServiceRequestUpdate) => {
    if (socket && isConnected) {
      socket.emit('service-request:update', update);
    }
  }, [socket, isConnected]);

  const joinServiceRequestRoom = useCallback((requestId: string) => {
    if (socket && isConnected) {
      socket.emit('join:service-request', requestId);
    }
  }, [socket, isConnected]);

  const leaveServiceRequestRoom = useCallback((requestId: string) => {
    if (socket && isConnected) {
      socket.emit('leave:service-request', requestId);
    }
  }, [socket, isConnected]);

  const subscribeToServiceRequestUpdates = useCallback((callback: (update: ServiceRequestUpdate) => void) => {
    serviceRequestCallbacks.add(callback);
  }, [serviceRequestCallbacks]);

  const unsubscribeFromServiceRequestUpdates = useCallback((callback: (update: ServiceRequestUpdate) => void) => {
    serviceRequestCallbacks.delete(callback);
  }, [serviceRequestCallbacks]);

  // Mechanic assignment functions
  const assignMechanic = useCallback((requestId: string, mechanicId: string, userId: string) => {
    if (socket && isConnected) {
      socket.emit('mechanic:assign', { requestId, mechanicId, userId });
    }
  }, [socket, isConnected]);

  const subscribeToMechanicAssignments = useCallback((callback: (assignment: any) => void) => {
    mechanicAssignmentCallbacks.add(callback);
  }, [mechanicAssignmentCallbacks]);

  const unsubscribeFromMechanicAssignments = useCallback((callback: (assignment: any) => void) => {
    mechanicAssignmentCallbacks.delete(callback);
  }, [mechanicAssignmentCallbacks]);

  // Chat functions
  const sendMessage = useCallback((requestId: string, message: string) => {
    if (socket && isConnected) {
      socket.emit('chat:message', {
        requestId,
        message,
        timestamp: Date.now()
      });
    }
  }, [socket, isConnected]);

  const subscribeToMessages = useCallback((callback: (message: any) => void) => {
    messageCallbacks.add(callback);
  }, [messageCallbacks]);

  const unsubscribeFromMessages = useCallback((callback: (message: any) => void) => {
    messageCallbacks.delete(callback);
  }, [messageCallbacks]);

  const value: SocketContextType = {
    socket,
    isConnected,
    onlineUsers,
    updateLocation,
    subscribeToLocationUpdates,
    unsubscribeFromLocationUpdates,
    updateServiceRequest,
    joinServiceRequestRoom,
    leaveServiceRequestRoom,
    subscribeToServiceRequestUpdates,
    unsubscribeFromServiceRequestUpdates,
    assignMechanic,
    subscribeToMechanicAssignments,
    unsubscribeFromMechanicAssignments,
    sendMessage,
    subscribeToMessages,
    unsubscribeFromMessages
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}