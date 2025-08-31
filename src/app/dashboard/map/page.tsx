import dynamic from 'next/dynamic';
import React from 'react';

// Dynamically import the map component to prevent SSR issues with Leaflet
const RealTimeMap = dynamic(() => import('@/components/features/map/RealTimeMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full flex items-center justify-center"><p>Loading Map...</p></div>
});

const MapPage = () => {
  return (
    <div className="h-full w-full">
      <div className="h-[calc(100vh-120px)] w-full bg-gray-100 rounded-lg overflow-hidden">
        <RealTimeMap />
      </div>
    </div>
  );
};

export default MapPage;
