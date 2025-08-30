'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/toast';
import { 
  Clock, 
  MapPin, 
  Phone, 
  Star, 
  CheckCircle, 
  XCircle,
  Navigation,
  AlertCircle,
  Car,
  Wrench,
  DollarSign,
  Timer,
  RefreshCw
} from 'lucide-react';

interface ServiceRequest {
  _id: string;
  requestId: string;
  service: {
    type: string;
    description: string;
    urgency: string;
  };
  vehicle: {
    make: string;
    model: string;
    year: number;
    color: string;
    licensePlate: string;
  };
  location: {
    address: string;
    landmark?: string;
  };
  status: string;
  timeline: {
    requested: Date;
    assigned?: Date;
    started?: Date;
    completed?: Date;
  };
  pricing: {
    total: number;
    currency: string;
  };
  mechanicId?: {
    _id: string;
    name: string;
    phone?: string;
    shopName?: string;
  };
  smartSuggestion?: {
    assignedProvider?: {
      name: string;
      distance: number;
      rating?: number;
      responseTime?: number;
    };
  };
}

interface ServiceInvitation {
  id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
  serviceType: string;
  description: string;
  urgency: string;
  distance: number;
  mechanicRank: number;
  timeline: {
    sentAt: Date;
    expiresAt: Date;
    respondedAt?: Date;
  };
  mechanic: {
    name: string;
    shopName?: string;
    phone?: string;
  };
  response?: {
    message?: string;
    estimatedArrival?: number;
    estimatedCost?: number;
  };
}

export function UserServiceRequests() {
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [invitations, setInvitations] = useState<ServiceInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'requests' | 'invitations'>('requests');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch service requests
      const requestsResponse = await fetch('/api/service-requests');
      if (requestsResponse.ok) {
        const requestsData = await requestsResponse.json();
        setServiceRequests(requestsData.requests || []);
      }

      // Fetch invitations
      const invitationsResponse = await fetch('/api/invitations');
      if (invitationsResponse.ok) {
        const invitationsData = await invitationsResponse.json();
        setInvitations(invitationsData.invitations || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Error', 'Failed to fetch service data');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'assigned': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'in-progress': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'completed': return 'bg-green-100 text-green-800 border-green-200';
      case 'cancelled': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'emergency': return 'bg-red-100 text-red-800 border-red-200';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-2 text-gray-600">Loading your services...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="flex space-x-1 bg-white rounded-lg p-1 shadow-lg">
        <button
          onClick={() => setActiveTab('requests')}
          className={`flex-1 py-2 px-4 rounded-md font-medium transition-all duration-200 ${
            activeTab === 'requests'
              ? 'bg-blue-600 text-white shadow-md'
              : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
          }`}
        >
          <div className="flex items-center justify-center gap-2">
            <Wrench className="h-4 w-4" />
            Service Requests ({serviceRequests.length})
          </div>
        </button>
        <button
          onClick={() => setActiveTab('invitations')}
          className={`flex-1 py-2 px-4 rounded-md font-medium transition-all duration-200 ${
            activeTab === 'invitations'
              ? 'bg-blue-600 text-white shadow-md'
              : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
          }`}
        >
          <div className="flex items-center justify-center gap-2">
            <Clock className="h-4 w-4" />
            Invitations ({invitations.length})
          </div>
        </button>
      </div>

      {/* Service Requests Tab */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          {serviceRequests.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <Wrench className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-semibold text-gray-600 mb-2">No Service Requests</h3>
                <p className="text-gray-500">You haven't made any service requests yet.</p>
                <Button className="mt-4" onClick={() => window.location.href = '/book-service'}>
                  Book a Service
                </Button>
              </CardContent>
            </Card>
          ) : (
            serviceRequests.map((request, index) => (
              <motion.div
                key={request._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle className="text-lg">#{request.requestId}</CardTitle>
                          <Badge className={getStatusColor(request.status)}>
                            {request.status.replace('-', ' ').toUpperCase()}
                          </Badge>
                          <Badge className={getUrgencyColor(request.service.urgency)}>
                            {request.service.urgency.toUpperCase()}
                          </Badge>
                        </div>
                        
                        <p className="text-gray-600 mb-2">{request.service.description}</p>
                        
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <div className="flex items-center gap-1">
                            <Car className="h-4 w-4" />
                            <span>{request.vehicle.make} {request.vehicle.model} ({request.vehicle.year})</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            <span>{request.location.address}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <DollarSign className="h-4 w-4" />
                            <span>{request.pricing.total} {request.pricing.currency}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent>
                    {/* Mechanic Information */}
                    {request.mechanicId && (
                      <div className="bg-blue-50 rounded-lg p-4 mb-4">
                        <h4 className="font-semibold text-gray-800 mb-2">Assigned Mechanic</h4>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{request.mechanicId.shopName || request.mechanicId.name}</p>
                            {request.mechanicId.phone && (
                              <p className="text-sm text-gray-600">{request.mechanicId.phone}</p>
                            )}
                          </div>
                          <Button variant="outline" size="sm">
                            <Phone className="h-4 w-4 mr-2" />
                            Call Mechanic
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Timeline */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-4">
                      <h4 className="font-semibold text-gray-800 mb-2">Timeline</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-blue-600" />
                          <span>Requested: {formatDate(request.timeline.requested)}</span>
                        </div>
                        {request.timeline.assigned && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            <span>Assigned: {formatDate(request.timeline.assigned)}</span>
                          </div>
                        )}
                        {request.timeline.started && (
                          <div className="flex items-center gap-2">
                            <Wrench className="h-4 w-4 text-purple-600" />
                            <span>Started: {formatDate(request.timeline.started)}</span>
                          </div>
                        )}
                        {request.timeline.completed && (
                          <div className="flex items-center gap-2">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                            <span>Completed: {formatDate(request.timeline.completed)}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      {request.status === 'assigned' && (
                        <Button className="bg-green-600 hover:bg-green-700">
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Track Service
                        </Button>
                      )}
                      {request.status === 'completed' && (
                        <Button variant="outline">
                          <Star className="h-4 w-4 mr-2" />
                          Rate Service
                        </Button>
                      )}
                      <Button variant="outline">
                        <Navigation className="h-4 w-4 mr-2" />
                        View Details
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Invitations Tab */}
      {activeTab === 'invitations' && (
        <div className="space-y-4">
          {invitations.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <Clock className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-semibold text-gray-600 mb-2">No Pending Invitations</h3>
                <p className="text-gray-500">You don't have any pending service invitations.</p>
              </CardContent>
            </Card>
          ) : (
            invitations.map((invitation, index) => (
              <motion.div
                key={invitation.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className={`border-l-4 ${
                  invitation.urgency === 'emergency' ? 'border-l-red-500' :
                  invitation.urgency === 'high' ? 'border-l-orange-500' :
                  invitation.urgency === 'medium' ? 'border-l-yellow-500' :
                  'border-l-green-500'
                }`}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle className="text-lg">{invitation.serviceType} Service</CardTitle>
                          <Badge className={getUrgencyColor(invitation.urgency)}>
                            {invitation.urgency.toUpperCase()}
                          </Badge>
                          <Badge className={getStatusColor(invitation.status)}>
                            {invitation.status.toUpperCase()}
                          </Badge>
                        </div>
                        
                        <p className="text-gray-600 mb-2">{invitation.description}</p>
                        
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <div className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            <span>{invitation.distance.toFixed(1)} km away</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4" />
                            <span>Rank #{invitation.mechanicRank}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Timer className="h-4 w-4" />
                            <span>Sent: {formatDate(invitation.timeline.sentAt)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent>
                    {/* Mechanic Information */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-4">
                      <h4 className="font-semibold text-gray-800 mb-2">Mechanic</h4>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{invitation.mechanic.shopName || invitation.mechanic.name}</p>
                          {invitation.mechanic.phone && (
                            <p className="text-sm text-gray-600">{invitation.mechanic.phone}</p>
                          )}
                        </div>
                        {invitation.mechanic.phone && (
                          <Button variant="outline" size="sm">
                            <Phone className="h-4 w-4 mr-2" />
                            Call
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Response Information */}
                    {invitation.response && (
                      <div className="bg-blue-50 rounded-lg p-4 mb-4">
                        <h4 className="font-semibold text-gray-800 mb-2">Mechanic Response</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          {invitation.response.estimatedArrival && (
                            <div>
                              <p className="text-gray-600">Estimated Arrival</p>
                              <p className="font-medium">{invitation.response.estimatedArrival} minutes</p>
                            </div>
                          )}
                          {invitation.response.estimatedCost && (
                            <div>
                              <p className="text-gray-600">Estimated Cost</p>
                              <p className="font-medium">${invitation.response.estimatedCost}</p>
                            </div>
                          )}
                          {invitation.response.message && (
                            <div className="md:col-span-2">
                              <p className="text-gray-600">Message</p>
                              <p className="font-medium">{invitation.response.message}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Status-specific Actions */}
                    {invitation.status === 'pending' && (
                      <div className="bg-yellow-50 rounded-lg p-4 mb-4">
                        <div className="flex items-center gap-2 text-yellow-800 mb-2">
                          <Clock className="h-4 w-4" />
                          <span className="font-medium">Waiting for Response</span>
                        </div>
                        <p className="text-yellow-700 text-sm">
                          The mechanic will respond within {Math.ceil((new Date(invitation.timeline.expiresAt).getTime() - new Date().getTime()) / (1000 * 60))} minutes
                        </p>
                      </div>
                    )}

                    {invitation.status === 'accepted' && (
                      <div className="bg-green-50 rounded-lg p-4 mb-4">
                        <div className="flex items-center gap-2 text-green-800 mb-2">
                          <CheckCircle className="h-4 w-4" />
                          <span className="font-medium">Request Accepted!</span>
                        </div>
                        <p className="text-green-700 text-sm">
                          Your service request has been accepted and is being processed.
                        </p>
                      </div>
                    )}

                    {invitation.status === 'rejected' && (
                      <div className="bg-red-50 rounded-lg p-4 mb-4">
                        <div className="flex items-center gap-2 text-red-800 mb-2">
                          <XCircle className="h-4 w-4" />
                          <span className="font-medium">Request Declined</span>
                        </div>
                        <p className="text-red-700 text-sm">
                          This mechanic is unavailable. You can select another mechanic.
                        </p>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      {invitation.status === 'accepted' && (
                        <Button className="bg-green-600 hover:bg-green-700">
                          <CheckCircle className="h-4 w-4 mr-2" />
                          View Service Request
                        </Button>
                      )}
                      {invitation.status === 'rejected' && (
                        <Button onClick={() => window.location.href = '/book-service'}>
                          <Wrench className="h-4 w-4 mr-2" />
                          Book Another Mechanic
                        </Button>
                      )}
                      <Button variant="outline">
                        <Navigation className="h-4 w-4 mr-2" />
                        Get Directions
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Refresh Button */}
      <div className="text-center">
        <Button onClick={fetchData} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>
    </div>
  );
}
