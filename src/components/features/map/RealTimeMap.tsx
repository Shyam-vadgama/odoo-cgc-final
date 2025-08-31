'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import { useSocket } from '@/components/providers/SocketProvider';
import { Mechanic, LocationUpdate } from './types';

// Haversine distance calculation function
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; // Radius of the Earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(2); // Distance in km
};

const containerStyle = {
  width: '100%',
  height: '100%'
};

const RealTimeMap = () => {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ""
  });
  const { isConnected, updateLocation, subscribeToLocationUpdates, unsubscribeFromLocationUpdates } = useSocket();
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [selectedMechanic, setSelectedMechanic] = useState<Mechanic | null>(null);

  // Fetch user's location and send updates via WebSocket
  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserPosition([latitude, longitude]);
        if (isConnected && updateLocation) {
          updateLocation(latitude, longitude);
        }
      },
      () => {
        setError('Unable to retrieve your location.');
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isConnected, updateLocation]);

  // Fetch nearby mechanics when user position is available
  useEffect(() => {
    if (userPosition) {
      const fetchMechanics = async () => {
        try {
          const [latitude, longitude] = userPosition;
          const response = await fetch(`/api/map/mechanics?latitude=${latitude}&longitude=${longitude}`);
          if (!response.ok) throw new Error('Failed to fetch mechanics.');
          const data = await response.json();
          console.log('[MAP-DEBUG] API Response:', data);
          setMechanics(data.mechanics || []);
        } catch (err: any) {
          setError(err.message);
        }
      };
      fetchMechanics();
    }
  }, [userPosition]);

  // Handle real-time mechanic location updates
  useEffect(() => {
    const handleLocationUpdate = (update: LocationUpdate) => {
      // We only care about mechanic updates on this map
      if (update.role !== 'mechanic') return;

      setMechanics((prevMechanics) => {
        const mechanicExists = prevMechanics.some((m) => m._id === update.userId);
        if (mechanicExists) {
          return prevMechanics.map((mechanic) =>
            mechanic._id === update.userId
              ? { ...mechanic, location: { type: 'Point', coordinates: [update.longitude, update.latitude] } }
              : mechanic
          );
        }
        // Optionally, you could add a new mechanic if they appear in real-time
        return prevMechanics;
      });
    };

    if (subscribeToLocationUpdates) {
      subscribeToLocationUpdates(handleLocationUpdate);
    }

    return () => {
      if (unsubscribeFromLocationUpdates) {
        unsubscribeFromLocationUpdates(handleLocationUpdate);
      }
    };
  }, [subscribeToLocationUpdates, unsubscribeFromLocationUpdates]);

  const handleSelectMechanic = async (mechanicId: string) => {
    try {
      const response = await fetch('/api/map/select-mechanic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mechanicId }),
      });

      if (!response.ok) throw new Error('Failed to select mechanic.');
      
      setNotification(`Mechanic selected successfully!`);
      setTimeout(() => setNotification(null), 3000);

    } catch (err: any) {
      setError(err.message);
    }
  };

    if (error) {
    return <div className="p-4 text-red-500">Error: {error}</div>;
  }

  if (!isLoaded || !userPosition) {
    return <div className="p-4">Loading Map...</div>;
  }

  return (
    <div className="relative h-full w-full">
      {notification && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-green-500 text-white p-2 rounded-md shadow-lg">
          {notification}
        </div>
      )}
      <GoogleMap
        mapContainerStyle={containerStyle}
        center={{ lat: userPosition[0], lng: userPosition[1] }}
        zoom={13}
      >
        {/* User Marker */}
        <Marker position={{ lat: userPosition[0], lng: userPosition[1] }} />

        {/* Mechanic Markers */}
        {mechanics.map((mechanic) => (
          <Marker
            key={mechanic._id}
            position={{ lat: mechanic.location.coordinates[1], lng: mechanic.location.coordinates[0] }}
            onClick={() => setSelectedMechanic(mechanic)}
            icon={{
              url: '/mechanic-icon.svg', // Ensure you have this icon in your public folder
              scaledSize: new window.google.maps.Size(40, 40)
            }}
          />
        ))}

        {selectedMechanic && (
          <InfoWindow
            position={{
              lat: selectedMechanic.location.coordinates[1],
              lng: selectedMechanic.location.coordinates[0]
            }}
            onCloseClick={() => setSelectedMechanic(null)}
          >
            <div className="font-sans p-2">
              <h3 className="font-bold text-lg">{selectedMechanic.name}</h3>
              <p className="text-sm">{selectedMechanic.shopName || 'Independent'}</p>
              <p className="text-xs text-gray-600">{selectedMechanic.profile.specialties?.join(', ')}</p>
              <p className="mt-2">
                Distance: {calculateDistance(userPosition[0], userPosition[1], selectedMechanic.location.coordinates[1], selectedMechanic.location.coordinates[0])} km
              </p>
              <button
                onClick={() => handleSelectMechanic(selectedMechanic._id)}
                className="mt-3 w-full bg-blue-500 text-white rounded px-3 py-1 text-sm hover:bg-blue-600 transition-colors"
              >
                Select
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
};

export default RealTimeMap;
