'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/toast';
import { 
  MapPin, 
  Car, 
  Phone, 
  Clock, 
  Star, 
  CheckCircle, 
  XCircle,
  Navigation,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { getCurrentLocation, calculateDistance } from '@/lib/location-utils';

interface VehicleDetails {
  make: string;
  model: string;
  year: number;
  color: string;
  licensePlate: string;
}

interface ServiceDetails {
  type: 'battery' | 'tires' | 'towing' | 'lockout' | 'engine' | 'brakes' | 'electrical' | 'other';
  description: string;
  urgency: 'low' | 'medium' | 'high' | 'emergency';
}

interface UserLocation {
  latitude: number;
  longitude: number;
  address: string;
  landmark?: string;
}

interface Mechanic {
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
  };
  profile: {
    rating?: number;
    completedJobs?: number;
    specialties?: string[];
    responseTime?: number;
  };
  distance: number;
}

interface BookingStatus {
  status: 'selecting' | 'booking' | 'pending' | 'accepted' | 'rejected' | 'completed';
  selectedMechanic?: Mechanic;
  invitationId?: string;
  message?: string;
}

const serviceTypes = [
  { value: 'battery', label: 'Battery Jump/Replacement', icon: '🔋' },
  { value: 'tires', label: 'Tire Change/Repair', icon: '🛞' },
  { value: 'towing', label: 'Towing Service', icon: '🚛' },
  { value: 'lockout', label: 'Car Lockout', icon: '🔐' },
  { value: 'engine', label: 'Engine Trouble', icon: '⚙️' },
  { value: 'brakes', label: 'Brake Issues', icon: '🛑' },
  { value: 'electrical', label: 'Electrical Problems', icon: '⚡' },
  { value: 'other', label: 'Other Services', icon: '🔧' }
];

const urgencyLevels = [
  { value: 'low', label: 'Low Priority', color: 'bg-green-500' },
  { value: 'medium', label: 'Medium Priority', color: 'bg-yellow-500' },
  { value: 'high', label: 'High Priority', color: 'bg-orange-500' },
  { value: 'emergency', label: 'Emergency', color: 'bg-red-500' }
];

export function ServiceBookingForm() {
  const [step, setStep] = useState<'vehicle' | 'service' | 'location' | 'mechanics' | 'booking'>('vehicle');
  const [vehicleDetails, setVehicleDetails] = useState<VehicleDetails>({
    make: '',
    model: '',
    year: new Date().getFullYear(),
    color: '',
    licensePlate: ''
  });
  const [serviceDetails, setServiceDetails] = useState<ServiceDetails>({
    type: 'battery',
    description: '',
    urgency: 'medium'
  });
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [nearbyMechanics, setNearbyMechanics] = useState<Mechanic[]>([]);
  const [bookingStatus, setBookingStatus] = useState<BookingStatus>({ status: 'selecting' });
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  // Get user's current location
  const handleGetLocation = async () => {
    setLocationLoading(true);
    try {
      const coordinates = await getCurrentLocation();
      
      // Reverse geocoding to get address (mock implementation)
      const address = `${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)}`;
      
      setUserLocation({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        address,
        landmark: ''
      });
      
      toast.success('Location Captured', 'Your location has been successfully captured.');
    } catch (error) {
      toast.error('Location Error', 'Could not get your location. Please enable location services.');
    } finally {
      setLocationLoading(false);
    }
  };

  // Find nearby mechanics when location is set
  useEffect(() => {
    if (userLocation && step === 'mechanics') {
      findNearbyMechanics();
    }
  }, [userLocation, step]);

  const findNearbyMechanics = async () => {
    if (!userLocation) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/location/nearby', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          radius: 5
        })
      });

      if (response.ok) {
        const data = await response.json();
        
        // Transform shop data to mechanic format
        const mechanics: Mechanic[] = [];
        
        data.data.shops.forEach((shop: any) => {
          // Add shop owner as a mechanic option
          if (shop.location && shop.location.latitude && shop.location.longitude) {
            mechanics.push({
              _id: shop._id,
              name: shop.name,
              shopName: shop.shopName,
              email: shop.email,
              phone: shop.phone,
              location: shop.location,
              profile: {
                rating: shop.profile?.rating || 0,
                completedJobs: shop.profile?.completedJobs || 0,
                specialties: [],
                responseTime: 30
              },
              distance: shop.distance || 0
            });
          }
          
          // Add shop employees as mechanic options
          if (shop.employees && Array.isArray(shop.employees)) {
            shop.employees.forEach((emp: any) => {
              if (emp.location && emp.location.latitude && emp.location.longitude) {
                mechanics.push({
                  _id: emp._id,
                  name: emp.name,
                  shopName: shop.shopName,
                  email: emp.email,
                  phone: emp.phone,
                  location: emp.location,
                  profile: {
                    rating: emp.profile?.rating || 0,
                    completedJobs: 0,
                    specialties: emp.profile?.specialties || [],
                    responseTime: emp.profile?.responseTime || 30
                  },
                  distance: emp.distance || 0
                });
              }
            });
          }
        });

        // Sort by distance and rating
        const sortedMechanics = mechanics
          .sort((a, b) => {
            if (a.distance !== b.distance) {
              return a.distance - b.distance;
            }
            return (b.profile.rating || 0) - (a.profile.rating || 0);
          })
          .slice(0, 10); // Limit to 10 mechanics

        setNearbyMechanics(sortedMechanics);
      } else {
        throw new Error('Failed to find nearby mechanics');
      }
    } catch (error) {
      console.error('Error finding nearby mechanics:', error);
      toast.error('Search Error', 'Could not find nearby mechanics. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle mechanic selection and booking
  const handleBookMechanic = async (mechanic: Mechanic) => {
    setBookingStatus({ 
      status: 'booking', 
      selectedMechanic: mechanic,
      message: 'Sending invitation to mechanic...' 
    });
    
    try {
      const response = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mechanicId: mechanic._id,
          serviceDetails: {
            ...serviceDetails,
            location: userLocation
          },
          vehicleDetails,
          userLocation,
          preferredRadius: 5,
          maxRadius: 15
        })
      });

      if (response.ok) {
        const data = await response.json();
        setBookingStatus({
          status: 'pending',
          selectedMechanic: mechanic,
          invitationId: data.invitation.id,
          message: 'Invitation sent! Waiting for mechanic response...'
        });
        
        // Start polling for response
        startPollingInvitationStatus(data.invitation.id);
        
        toast.success('Invitation Sent', `Your request has been sent to ${mechanic.shopName || mechanic.name}.`);
      } else {
        throw new Error('Failed to send invitation');
      }
    } catch (error) {
      setBookingStatus({ status: 'selecting' });
      toast.error('Booking Error', 'Could not send invitation. Please try again.');
    }
  };

  // Poll for invitation status updates
  const startPollingInvitationStatus = (invitationId: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/invitations/${invitationId}`);
        if (response.ok) {
          const data = await response.json();
          
          if (data.invitation.status === 'accepted') {
            setBookingStatus({
              status: 'accepted',
              selectedMechanic: bookingStatus.selectedMechanic,
              invitationId,
              message: 'Great! Your service request has been accepted.'
            });
            clearInterval(interval);
            toast.success('Request Accepted', 'The mechanic has accepted your request!');
          } else if (data.invitation.status === 'rejected') {
            setBookingStatus({
              status: 'rejected',
              selectedMechanic: bookingStatus.selectedMechanic,
              invitationId,
              message: 'The mechanic is unavailable. Please select another mechanic.'
            });
            clearInterval(interval);
            toast.error('Request Declined', 'The mechanic is unavailable. You can select another mechanic.');
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    }, 5000); // Poll every 5 seconds

    // Stop polling after 30 minutes
    setTimeout(() => clearInterval(interval), 30 * 60 * 1000);
  };

  // Reset to select another mechanic
  const handleSelectAnotherMechanic = () => {
    setBookingStatus({ status: 'selecting' });
    setStep('mechanics');
  };

  const canProceedToNext = () => {
    switch (step) {
      case 'vehicle':
        return vehicleDetails.make && vehicleDetails.model && vehicleDetails.color && vehicleDetails.licensePlate;
      case 'service':
        return serviceDetails.description.trim().length > 0;
      case 'location':
        return userLocation !== null;
      default:
        return false;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Progress Bar */}
      <div className="flex items-center justify-between mb-8">
        {['vehicle', 'service', 'location', 'mechanics', 'booking'].map((stepName, index) => (
          <div key={stepName} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
              ${['vehicle', 'service', 'location'].indexOf(step) >= index || step === 'mechanics' || step === 'booking'
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-600'}`}>
              {index + 1}
            </div>
            {index < 4 && (
              <div className={`w-16 h-1 mx-2 
                ${['vehicle', 'service'].indexOf(step) > index || step === 'mechanics' || step === 'booking'
                  ? 'bg-blue-600' 
                  : 'bg-gray-200'}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Vehicle Details */}
      {step === 'vehicle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Car className="h-5 w-5" />
                Vehicle Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Make</label>
                  <input
                    type="text"
                    value={vehicleDetails.make}
                    onChange={(e) => setVehicleDetails(prev => ({ ...prev, make: e.target.value }))}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Toyota, Honda, Ford"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Model</label>
                  <input
                    type="text"
                    value={vehicleDetails.model}
                    onChange={(e) => setVehicleDetails(prev => ({ ...prev, model: e.target.value }))}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Camry, Civic, F-150"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Year</label>
                  <input
                    type="number"
                    min="1990"
                    max={new Date().getFullYear() + 1}
                    value={vehicleDetails.year}
                    onChange={(e) => setVehicleDetails(prev => ({ ...prev, year: parseInt(e.target.value) }))}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Color</label>
                  <input
                    type="text"
                    value={vehicleDetails.color}
                    onChange={(e) => setVehicleDetails(prev => ({ ...prev, color: e.target.value }))}
                    className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Red, Blue, Silver"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">License Plate</label>
                <input
                  type="text"
                  value={vehicleDetails.licensePlate}
                  onChange={(e) => setVehicleDetails(prev => ({ ...prev, licensePlate: e.target.value.toUpperCase() }))}
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., ABC123"
                />
              </div>
              <Button 
                onClick={() => setStep('service')} 
                disabled={!canProceedToNext()}
                className="w-full"
              >
                Continue to Service Details
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Step 2: Service Details */}
      {step === 'service' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Service Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Service Type</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {serviceTypes.map((service) => (
                    <button
                      key={service.value}
                      onClick={() => setServiceDetails(prev => ({ ...prev, type: service.value as any }))}
                      className={`p-3 rounded-md border text-sm text-center transition-colors
                        ${serviceDetails.type === service.value 
                          ? 'bg-blue-600 text-white border-blue-600' 
                          : 'bg-white text-gray-700 border-gray-300 hover:border-blue-300'}`}
                    >
                      <div className="text-lg mb-1">{service.icon}</div>
                      {service.label}
                    </button>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-2">Priority Level</label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {urgencyLevels.map((level) => (
                    <button
                      key={level.value}
                      onClick={() => setServiceDetails(prev => ({ ...prev, urgency: level.value as any }))}
                      className={`p-2 rounded-md border text-sm font-medium transition-colors
                        ${serviceDetails.urgency === level.value 
                          ? `${level.color} text-white` 
                          : 'bg-white text-gray-700 border-gray-300 hover:border-gray-400'}`}
                    >
                      {level.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Problem Description</label>
                <textarea
                  value={serviceDetails.description}
                  onChange={(e) => setServiceDetails(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500 h-24"
                  placeholder="Please describe the issue you're experiencing..."
                />
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep('vehicle')} className="flex-1">
                  Back
                </Button>
                <Button 
                  onClick={() => setStep('location')} 
                  disabled={!canProceedToNext()}
                  className="flex-1"
                >
                  Continue to Location
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Step 3: Location */}
      {step === 'location' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Your Location
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!userLocation ? (
                <div className="text-center py-8">
                  <Navigation className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-600 mb-4">We need your location to find nearby mechanics</p>
                  <Button 
                    onClick={handleGetLocation}
                    disabled={locationLoading}
                    className="flex items-center gap-2"
                  >
                    {locationLoading ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <MapPin className="h-4 w-4" />
                    )}
                    {locationLoading ? 'Getting Location...' : 'Get My Location'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 bg-green-50 border border-green-200 rounded-md">
                    <div className="flex items-center gap-2 text-green-800">
                      <CheckCircle className="h-4 w-4" />
                      <span className="font-medium">Location Captured</span>
                    </div>
                    <p className="text-green-700 mt-1">{userLocation.address}</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">Landmark (Optional)</label>
                    <input
                      type="text"
                      value={userLocation.landmark || ''}
                      onChange={(e) => setUserLocation(prev => prev ? { ...prev, landmark: e.target.value } : null)}
                      className="w-full p-2 border rounded-md focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g., Near McDonald's, Behind Gas Station"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setStep('service')} className="flex-1">
                      Back
                    </Button>
                    <Button 
                      onClick={() => setStep('mechanics')} 
                      disabled={!canProceedToNext()}
                      className="flex-1"
                    >
                      Find Nearby Mechanics
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Step 4: Mechanic Selection */}
      {step === 'mechanics' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Select a Mechanic</CardTitle>
              <p className="text-gray-600">
                {nearbyMechanics.length > 0 
                  ? `Found ${nearbyMechanics.length} nearby mechanics` 
                  : 'Searching for nearby mechanics...'}
              </p>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-8 w-8 animate-spin mx-auto text-blue-600 mb-4" />
                  <p className="text-gray-600">Finding nearby mechanics...</p>
                </div>
              ) : nearbyMechanics.length === 0 ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-8 w-8 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-600 mb-4">No mechanics found in your area</p>
                  <Button onClick={findNearbyMechanics} variant="outline">
                    Try Again
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {nearbyMechanics.map((mechanic, index) => (
                    <motion.div
                      key={mechanic._id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold">{mechanic.shopName || mechanic.name}</h3>
                            <Badge className="bg-blue-100 text-blue-800">
                              #{index + 1} Nearest
                            </Badge>
                            {mechanic.location.isOnline && (
                              <Badge className="bg-green-100 text-green-800">Online</Badge>
                            )}
                          </div>
                          
                          <div className="space-y-1 text-sm text-gray-600">
                            <div className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              <span>{mechanic.distance.toFixed(1)} km away</span>
                            </div>
                            {mechanic.profile.rating && (
                              <div className="flex items-center gap-1">
                                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                                <span>{mechanic.profile.rating}/5 ({mechanic.profile.completedJobs || 0} jobs)</span>
                              </div>
                            )}
                            {mechanic.profile.responseTime && (
                              <div className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                <span>~{mechanic.profile.responseTime} min response</span>
                              </div>
                            )}
                            {mechanic.profile.specialties && mechanic.profile.specialties.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {mechanic.profile.specialties.slice(0, 3).map((specialty) => (
                                  <Badge key={specialty} variant="outline" className="text-xs">
                                    {specialty}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {mechanic.phone && (
                              <div className="flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                <span>{mechanic.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <Button 
                          onClick={() => handleBookMechanic(mechanic)}
                          disabled={bookingStatus.status !== 'selecting'}
                          className="ml-4"
                        >
                          {bookingStatus.status === 'selecting' ? 'Book Now' : 'Booking...'}
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                  
                  <Button variant="outline" onClick={() => setStep('location')} className="w-full">
                    Back to Location
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Step 5: Booking Status */}
      {(bookingStatus.status === 'booking' || bookingStatus.status === 'pending' || 
        bookingStatus.status === 'accepted' || bookingStatus.status === 'rejected') && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Card>
            <CardHeader>
              <CardTitle>Booking Status</CardTitle>
            </CardHeader>
            <CardContent className="text-center py-8">
              {bookingStatus.status === 'booking' && (
                <div>
                  <RefreshCw className="h-12 w-12 animate-spin mx-auto text-blue-600 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Sending Invitation</h3>
                  <p className="text-gray-600">{bookingStatus.message}</p>
                </div>
              )}
              
              {bookingStatus.status === 'pending' && (
                <div>
                  <Clock className="h-12 w-12 mx-auto text-yellow-600 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Waiting for Response</h3>
                  <p className="text-gray-600 mb-4">{bookingStatus.message}</p>
                  <p className="text-sm text-gray-500">
                    Mechanic: {bookingStatus.selectedMechanic?.shopName || bookingStatus.selectedMechanic?.name}
                  </p>
                </div>
              )}
              
              {bookingStatus.status === 'accepted' && (
                <div>
                  <CheckCircle className="h-12 w-12 mx-auto text-green-600 mb-4" />
                  <h3 className="text-lg font-semibold text-green-800 mb-2">Request Accepted!</h3>
                  <p className="text-gray-600 mb-4">{bookingStatus.message}</p>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <h4 className="font-semibold text-green-800 mb-2">Your Mechanic</h4>
                    <p className="text-green-700">{bookingStatus.selectedMechanic?.shopName || bookingStatus.selectedMechanic?.name}</p>
                    {bookingStatus.selectedMechanic?.phone && (
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <Phone className="h-4 w-4" />
                        <span>{bookingStatus.selectedMechanic.phone}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {bookingStatus.status === 'rejected' && (
                <div>
                  <XCircle className="h-12 w-12 mx-auto text-red-600 mb-4" />
                  <h3 className="text-lg font-semibold text-red-800 mb-2">Request Declined</h3>
                  <p className="text-gray-600 mb-4">{bookingStatus.message}</p>
                  <Button onClick={handleSelectAnotherMechanic}>
                    Select Another Mechanic
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}