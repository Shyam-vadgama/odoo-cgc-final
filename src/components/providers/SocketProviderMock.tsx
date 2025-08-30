'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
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
  socket: any | null;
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
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<LocationUpdate[]>([]);

  // Callback registries
  const [locationCallbacks] = useState<Set<(update: LocationUpdate) => void>>(new Set());
  const [serviceRequestCallbacks] = useState<Set<(update: ServiceRequestUpdate) => void>>(new Set());
  const [mechanicAssignmentCallbacks] = useState<Set<(assignment: any) => void>>(new Set());
  const [messageCallbacks] = useState<Set<(message: any) => void>>(new Set());

  // Mock connection simulation
  useEffect(() => {
    if (session?.user?.id) {
      // Simulate connection after a short delay
      const timer = setTimeout(() => {
        setIsConnected(true);
        console.log('Mock Socket.IO connection established');
        
        // Add some mock online users for demonstration
        const mockUsers: LocationUpdate[] = [
          {
            userId: 'mock-user-1',
            name: 'John\'s Auto Shop',
            latitude: 40.7128,
            longitude: -74.0060,
            timestamp: Date.now(),
            role: 'admin'
          },
          {
            userId: 'mock-user-2',
            name: 'Mike the Mechanic',
            latitude: 40.7589,
            longitude: -73.9851,
            timestamp: Date.now(),
            role: 'mechanic'
          }
        ];
        setOnlineUsers(mockUsers);
      }, 1000);

      return () => {
        clearTimeout(timer);
        setIsConnected(false);
        setOnlineUsers([]);
      };
    }
  }, [session?.user?.id]);

  // Location functions
  const updateLocation = useCallback((latitude: number, longitude: number) => {
    if (session?.user?.id) {
      console.log(`Mock location update: ${latitude}, ${longitude}`);
      
      // Simulate API call to update location
      fetch('/api/location/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude,
          longitude,
          isOnline: true
        }),
      }).catch(error => {
        console.warn('Location update API call failed:', error);
      });

      // Simulate real-time notification to other users
      const locationUpdate: LocationUpdate = {
        userId: session.user.id,
        name: session.user.name || 'User',
        latitude,
        longitude,
        timestamp: Date.now(),
        role: session.user.role as string
      };

      // Notify all subscribed callbacks
      locationCallbacks.forEach(callback => {
        try {
          callback(locationUpdate);
        } catch (error) {
          console.error('Error in location callback:', error);
        }
      });
    }
  }, [session?.user, locationCallbacks]);

  const subscribeToLocationUpdates = useCallback((callback: (update: LocationUpdate) => void) => {
    locationCallbacks.add(callback);
  }, [locationCallbacks]);

  const unsubscribeFromLocationUpdates = useCallback((callback: (update: LocationUpdate) => void) => {
    locationCallbacks.delete(callback);
  }, [locationCallbacks]);

  // Service request functions
  const updateServiceRequest = useCallback((update: ServiceRequestUpdate) => {
    console.log('Mock service request update:', update);
    serviceRequestCallbacks.forEach(callback => {
      try {
        callback(update);
      } catch (error) {
        console.error('Error in service request callback:', error);
      }
    });
  }, [serviceRequestCallbacks]);

  const joinServiceRequestRoom = useCallback((requestId: string) => {
    console.log(`Mock joining service request room: ${requestId}`);
  }, []);

  const leaveServiceRequestRoom = useCallback((requestId: string) => {
    console.log(`Mock leaving service request room: ${requestId}`);
  }, []);

  const subscribeToServiceRequestUpdates = useCallback((callback: (update: ServiceRequestUpdate) => void) => {
    serviceRequestCallbacks.add(callback);
  }, [serviceRequestCallbacks]);

  const unsubscribeFromServiceRequestUpdates = useCallback((callback: (update: ServiceRequestUpdate) => void) => {
    serviceRequestCallbacks.delete(callback);
  }, [serviceRequestCallbacks]);

  // Mechanic assignment functions
  const assignMechanic = useCallback((requestId: string, mechanicId: string, userId: string) => {
    console.log(`Mock mechanic assignment: ${mechanicId} to request ${requestId}`);
    
    const assignment = {
      requestId,
      mechanicId,
      userId,
      timestamp: Date.now()
    };

    mechanicAssignmentCallbacks.forEach(callback => {
      try {
        callback(assignment);
      } catch (error) {
        console.error('Error in mechanic assignment callback:', error);
      }
    });
  }, [mechanicAssignmentCallbacks]);

  const subscribeToMechanicAssignments = useCallback((callback: (assignment: any) => void) => {
    mechanicAssignmentCallbacks.add(callback);
  }, [mechanicAssignmentCallbacks]);

  const unsubscribeFromMechanicAssignments = useCallback((callback: (assignment: any) => void) => {
    mechanicAssignmentCallbacks.delete(callback);
  }, [mechanicAssignmentCallbacks]);

  // Chat functions
  const sendMessage = useCallback((requestId: string, message: string) => {
    console.log(`Mock message sent to ${requestId}:`, message);
    
    const messageData = {
      requestId,
      message,
      userId: session?.user?.id,
      userName: session?.user?.name,
      timestamp: Date.now()
    };

    messageCallbacks.forEach(callback => {
      try {
        callback(messageData);
      } catch (error) {
        console.error('Error in message callback:', error);
      }
    });
  }, [session?.user, messageCallbacks]);

  const subscribeToMessages = useCallback((callback: (message: any) => void) => {
    messageCallbacks.add(callback);
  }, [messageCallbacks]);

  const unsubscribeFromMessages = useCallback((callback: (message: any) => void) => {
    messageCallbacks.delete(callback);
  }, [messageCallbacks]);

  const value: SocketContextType = {
    socket: { connected: isConnected }, // Mock socket object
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