'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MechanicInvitations } from '@/components/features/MechanicInvitations';
import { UserServiceRequests } from '@/components/features/UserServiceRequests';

export default function TestMechanicFlow() {
  const [activeView, setActiveView] = useState<'mechanic' | 'user'>('mechanic');

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Mechanic Invitation Flow Test
          </h1>
          <p className="text-gray-600">
            Test the complete flow from user booking to mechanic acceptance
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex justify-center mb-8">
          <div className="flex space-x-1 bg-white rounded-lg p-1 shadow-lg">
            <button
              onClick={() => setActiveView('mechanic')}
              className={`px-6 py-2 rounded-md font-medium transition-all duration-200 ${
                activeView === 'mechanic'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
              }`}
            >
              Mechanic View
            </button>
            <button
              onClick={() => setActiveView('user')}
              className={`px-6 py-2 rounded-md font-medium transition-all duration-200 ${
                activeView === 'user'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
              }`}
            >
              User View
            </button>
          </div>
        </div>

        {/* Instructions */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>How to Test</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-gray-800 mb-2">1. User Side (Book Service)</h3>
                <ul className="list-disc list-inside text-gray-600 space-y-1">
                  <li>Go to <code className="bg-gray-100 px-2 py-1 rounded">/book-service</code> to create a service request</li>
                  <li>Fill out vehicle details, service type, and location</li>
                  <li>Select a nearby mechanic from the list</li>
                  <li>Send invitation to the mechanic</li>
                </ul>
              </div>
              
              <div>
                <h3 className="font-semibold text-gray-800 mb-2">2. Mechanic Side (Accept/Reject)</h3>
                <ul className="list-disc list-inside text-gray-600 space-y-1">
                  <li>Switch to "Mechanic View" above</li>
                  <li>View pending service invitations</li>
                  <li>Accept or reject invitations with details</li>
                  <li>Provide estimated arrival time and cost</li>
                </ul>
              </div>
              
              <div>
                <h3 className="font-semibold text-gray-800 mb-2">3. User Side (Track Status)</h3>
                <ul className="list-disc list-inside text-gray-600 space-y-1">
                  <li>Switch to "User View" above</li>
                  <li>View service requests and invitation status</li>
                  <li>Track mechanic responses and service progress</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Content */}
        <div className="space-y-6">
          {activeView === 'mechanic' ? (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Badge className="bg-blue-100 text-blue-800">Mechanic Dashboard</Badge>
                <span className="text-gray-600">View and respond to service invitations</span>
              </div>
              <MechanicInvitations mechanicId="test-mechanic-id" />
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Badge className="bg-green-100 text-green-800">User Dashboard</Badge>
                <span className="text-gray-600">Track service requests and invitations</span>
              </div>
              <UserServiceRequests />
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="mt-8 text-center">
          <div className="flex justify-center gap-4">
            <Button 
              onClick={() => window.open('/book-service', '_blank')}
              className="bg-green-600 hover:bg-green-700"
            >
              Open Book Service Page
            </Button>
            <Button 
              onClick={() => window.open('/dashboard', '_blank')}
              variant="outline"
            >
              Open Main Dashboard
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
