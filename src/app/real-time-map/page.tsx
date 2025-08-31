'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import RealTimeLocationMap from '@/components/features/RealTimeLocationMap';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, User, Settings, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';

interface SelectedMechanic {
  _id: string;
  name: string;
  shopName?: string;
  email: string;
  phone?: string;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
    isOnline?: boolean;
    lastUpdated?: Date;
  };
  profile: {
    rating?: number;
    completedJobs?: number;
    specialties?: string[];
    responseTime?: number;
    reliability?: number;
  };
  distance?: number;
}

export default function RealTimeMapPage() {
  const { data: session } = useSession();
  const [selectedMechanic, setSelectedMechanic] = useState<SelectedMechanic | null>(null);
  const [searchRadius, setSearchRadius] = useState(5);

  const handleMechanicSelect = (mechanic: SelectedMechanic) => {
    setSelectedMechanic(mechanic);
  };

  const clearSelection = () => {
    setSelectedMechanic(null);
  };

  if (!session) {
    return (
      <div className=\"min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center\">
        <Card className=\"w-full max-w-md\">
          <CardContent className=\"p-6 text-center\">
            <h2 className=\"text-xl font-semibold mb-4\">Authentication Required</h2>
            <p className=\"text-gray-600 mb-4\">
              Please sign in to access the real-time location map.
            </p>
            <Link href=\"/auth/signin\">
              <Button>Sign In</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className=\"min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100\">
      {/* Header */}
      <header className=\"bg-white shadow-sm border-b\">
        <div className=\"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8\">
          <div className=\"flex items-center justify-between h-16\">
            <div className=\"flex items-center space-x-4\">
              <Link href=\"/dashboard\">
                <Button variant=\"ghost\" size=\"sm\">
                  <ArrowLeft className=\"h-4 w-4 mr-2\" />
                  Back to Dashboard
                </Button>
              </Link>
              <div className=\"flex items-center space-x-2\">
                <MapPin className=\"h-6 w-6 text-blue-600\" />
                <h1 className=\"text-xl font-bold text-gray-900\">
                  Real-Time Mechanic Map
                </h1>
              </div>
            </div>
            
            <div className=\"flex items-center space-x-4\">
              <div className=\"flex items-center space-x-2\">
                <User className=\"h-4 w-4 text-gray-500\" />
                <span className=\"text-sm text-gray-700\">{session.user?.name}</span>
              </div>
              
              <div className=\"flex items-center space-x-2\">
                <label className=\"text-sm text-gray-700\">Radius:</label>
                <select
                  value={searchRadius}
                  onChange={(e) => setSearchRadius(Number(e.target.value))}
                  className=\"text-sm border rounded px-2 py-1\"
                >
                  <option value={2}>2 km</option>
                  <option value={5}>5 km</option>
                  <option value={10}>10 km</option>
                  <option value={20}>20 km</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className=\"max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6\">
        <div className=\"grid grid-cols-1 lg:grid-cols-3 gap-6\">
          {/* Map Section */}
          <div className=\"lg:col-span-2\">
            <Card className=\"shadow-xl\">
              <CardHeader>
                <CardTitle className=\"flex items-center space-x-2\">
                  <MapPin className=\"h-5 w-5 text-blue-600\" />
                  <span>Live Location Map</span>
                  <Badge variant=\"outline\" className=\"text-green-600 border-green-600\">
                    <div className=\"w-2 h-2 bg-green-500 rounded-full mr-1\"></div>
                    Real-Time
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className=\"p-0\">
                <RealTimeLocationMap
                  onMechanicSelect={handleMechanicSelect}
                  selectedMechanicId={selectedMechanic?._id}
                  radius={searchRadius}
                  showRadius={true}
                  height=\"600px\"
                  className=\"rounded-b-lg\"
                />
              </CardContent>
            </Card>
          </div>

          {/* Side Panel */}
          <div className=\"space-y-6\">
            {/* Instructions */}
            <Card>
              <CardHeader>
                <CardTitle className=\"text-lg\">How to Use</CardTitle>
              </CardHeader>
              <CardContent className=\"space-y-3\">
                <div className=\"flex items-start space-x-3\">
                  <div className=\"w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs font-bold\">
                    1
                  </div>
                  <p className=\"text-sm text-gray-600\">
                    Your location is shown as a green marker with \"U\"
                  </p>
                </div>
                <div className=\"flex items-start space-x-3\">
                  <div className=\"w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white text-xs font-bold\">
                    2
                  </div>
                  <p className=\"text-sm text-gray-600\">
                    Mechanics appear as red markers with \"M\"
                  </p>
                </div>
                <div className=\"flex items-start space-x-3\">
                  <div className=\"w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-bold\">
                    3
                  </div>
                  <p className=\"text-sm text-gray-600\">
                    Click on any mechanic marker to see details and select them
                  </p>
                </div>
                <div className=\"flex items-start space-x-3\">
                  <div className=\"w-6 h-6 bg-yellow-400 rounded-full flex items-center justify-center text-white text-xs font-bold\">
                    4
                  </div>
                  <p className=\"text-sm text-gray-600\">
                    Selected mechanics get a golden highlight
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Selected Mechanic */}
            {selectedMechanic ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className=\"border-green-200 bg-green-50\">
                  <CardHeader>
                    <CardTitle className=\"text-lg text-green-800\">
                      Selected Mechanic
                    </CardTitle>
                  </CardHeader>
                  <CardContent className=\"space-y-4\">
                    <div>
                      <h3 className=\"font-semibold text-lg\">
                        {selectedMechanic.shopName || selectedMechanic.name}
                      </h3>
                      {selectedMechanic.shopName && (
                        <p className=\"text-sm text-gray-600\">{selectedMechanic.name}</p>
                      )}
                    </div>

                    {selectedMechanic.distance && (
                      <div className=\"flex items-center space-x-2\">
                        <MapPin className=\"h-4 w-4 text-gray-500\" />
                        <span className=\"text-sm\">
                          {selectedMechanic.distance.toFixed(1)} km away
                        </span>
                      </div>
                    )}

                    {selectedMechanic.profile.rating && (
                      <div className=\"flex items-center space-x-2\">
                        <div className=\"flex items-center\">
                          <span className=\"text-yellow-500\">★</span>
                          <span className=\"text-sm ml-1\">
                            {selectedMechanic.profile.rating.toFixed(1)} 
                            ({selectedMechanic.profile.completedJobs || 0} jobs)
                          </span>
                        </div>
                      </div>
                    )}

                    {selectedMechanic.profile.specialties && selectedMechanic.profile.specialties.length > 0 && (
                      <div>
                        <p className=\"text-sm font-medium mb-2\">Specialties:</p>
                        <div className=\"flex flex-wrap gap-1\">
                          {selectedMechanic.profile.specialties.map((specialty, index) => (
                            <Badge key={index} variant=\"secondary\" className=\"text-xs\">
                              {specialty}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedMechanic.phone && (
                      <div>
                        <p className=\"text-sm font-medium\">Phone:</p>
                        <p className=\"text-sm text-gray-600\">{selectedMechanic.phone}</p>
                      </div>
                    )}

                    <div className=\"flex space-x-2\">
                      <Button
                        onClick={clearSelection}
                        variant=\"outline\"
                        size=\"sm\"
                        className=\"flex-1\"
                      >
                        Clear Selection
                      </Button>
                      <Link href={`/book-service?mechanicId=${selectedMechanic._id}`}>
                        <Button size=\"sm\" className=\"flex-1\">
                          Book Service
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ) : (
              <Card className=\"border-gray-200\">
                <CardHeader>
                  <CardTitle className=\"text-lg text-gray-700\">
                    No Mechanic Selected
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className=\"text-sm text-gray-600\">
                    Click on a mechanic marker on the map to view their details and select them.
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Map Features */}
            <Card>
              <CardHeader>
                <CardTitle className=\"text-lg\">Map Features</CardTitle>
              </CardHeader>
              <CardContent className=\"space-y-3\">
                <div className=\"flex items-center justify-between\">
                  <span className=\"text-sm\">Real-time updates</span>
                  <Badge variant=\"outline\" className=\"text-green-600 border-green-600\">
                    Active
                  </Badge>
                </div>
                <div className=\"flex items-center justify-between\">
                  <span className=\"text-sm\">Distance calculation</span>
                  <Badge variant=\"outline\">Haversine</Badge>
                </div>
                <div className=\"flex items-center justify-between\">
                  <span className=\"text-sm\">Location tracking</span>
                  <Badge variant=\"outline\">WebSocket</Badge>
                </div>
                <div className=\"flex items-center justify-between\">
                  <span className=\"text-sm\">Search radius</span>
                  <Badge variant=\"outline\">{searchRadius} km</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
