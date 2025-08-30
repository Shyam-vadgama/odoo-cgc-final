# Mechanic Invitation System

This document describes the implementation of the mechanic invitation system where users can select nearby mechanics when booking services, and mechanics can accept or reject those requests.

## Overview

The system implements a complete flow from user service booking to mechanic response:

1. **User Service Booking**: Users fill out service details and select from nearby mechanics
2. **Mechanic Invitation**: System sends invitations to selected mechanics
3. **Mechanic Response**: Mechanics can accept or reject invitations with details
4. **Service Creation**: Accepted invitations automatically create service requests
5. **Status Tracking**: Users can track invitation and service status

## Components

### 1. ServiceBookingForm (`src/components/forms/ServiceBookingForm.tsx`)

The main form for users to book services:

- **Steps**: Vehicle details → Service details → Location → Mechanic selection → Booking
- **Mechanic Selection**: Shows nearby mechanics with distance, rating, and specialties
- **Invitation System**: Sends invitations to selected mechanics
- **Real-time Updates**: Polls for invitation status changes

### 2. MechanicInvitations (`src/components/features/MechanicInvitations.tsx`)

Component for mechanics to view and respond to invitations:

- **Invitation List**: Shows all pending invitations with service details
- **Response Form**: Mechanics can accept/reject with estimated arrival time and cost
- **Customer Info**: Displays user and vehicle information
- **Action Buttons**: Get directions, call customer, etc.

### 3. UserServiceRequests (`src/components/features/UserServiceRequests.tsx`)

Component for users to track their service requests and invitations:

- **Dual Tabs**: Service Requests and Invitations
- **Status Tracking**: Real-time updates on invitation and service status
- **Mechanic Info**: Contact details for assigned mechanics
- **Timeline**: Complete service request timeline

## API Endpoints

### 1. Nearby Mechanics (`/api/location/nearby`)

Finds mechanics within a specified radius:

```typescript
POST /api/location/nearby
{
  "latitude": number,
  "longitude": number,
  "radius": number
}
```

Returns shops with mechanics, sorted by distance and rating.

### 2. Service Invitations (`/api/invitations`)

Manages the invitation system:

- **POST**: Create new invitation
- **GET**: List user's invitations

### 3. Individual Invitation (`/api/invitations/[id]`)

Handles invitation responses:

- **PUT**: Accept/reject invitation
- **DELETE**: Cancel invitation

### 4. Service Requests (`/api/service-requests`)

Manages service requests:

- **POST**: Create new service request
- **GET**: List user's service requests

## Data Models

### ServiceInvitation

```typescript
interface IServiceInvitation {
  userId: ObjectId;           // User who created the invitation
  mechanicId: ObjectId;       // Mechanic being invited
  serviceDetails: {           // Service information
    type: string;
    description: string;
    urgency: string;
    location: Location;
  };
  vehicleDetails: Vehicle;    // Vehicle information
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
  response?: {                // Mechanic's response
    message?: string;
    estimatedArrival?: number;
    estimatedCost?: number;
  };
  timeline: {                 // Important timestamps
    sentAt: Date;
    expiresAt: Date;
    respondedAt?: Date;
  };
  metadata: {                 // Additional information
    distance: number;
    mechanicRank: number;
    fallbackOptions: ObjectId[];
  };
}
```

### ServiceRequest

```typescript
interface IServiceRequest {
  userId: ObjectId;           // User requesting service
  adminId?: ObjectId;         // Shop owner
  mechanicId?: ObjectId;      // Assigned mechanic
  service: ServiceDetails;    // Service information
  vehicle: VehicleDetails;    // Vehicle information
  location: Location;         // Service location
  status: RequestStatus;      // Current status
  timeline: Timeline;         // Service timeline
  pricing: Pricing;           // Cost breakdown
  smartSuggestion?: SmartSuggestion; // AI suggestions
}
```

## User Flow

### 1. User Books Service

1. User navigates to `/book-service`
2. Fills out vehicle details (make, model, year, color, license plate)
3. Selects service type and urgency level
4. Provides location (auto-detected or manual)
5. Views list of nearby mechanics with ratings and specialties
6. Selects preferred mechanic
7. System sends invitation to selected mechanic

### 2. Mechanic Receives Invitation

1. Mechanic sees invitation in dashboard
2. Views customer and vehicle details
3. Can accept or reject the invitation
4. If accepting, provides:
   - Estimated arrival time
   - Estimated cost
   - Optional message
5. System creates service request automatically

### 3. User Tracks Status

1. User can view invitation status in real-time
2. Sees mechanic's response and estimates
3. Tracks service request progress
4. Can contact assigned mechanic

## Features

### Real-time Updates

- Invitation status polling every 5 seconds
- Automatic status updates
- Real-time mechanic responses

### Smart Matching

- Distance-based mechanic ranking
- Rating and experience consideration
- Specialty matching for service types
- Fallback options if primary mechanic unavailable

### User Experience

- Multi-step form with progress indication
- Responsive design for mobile and desktop
- Clear status indicators and notifications
- Easy navigation between different views

### Mechanic Tools

- Detailed customer information
- Vehicle specifications
- Location and directions
- Contact information
- Response templates

## Testing

Use the test page at `/test-mechanic-flow` to:

1. **Test User Flow**: Switch to "User View" to see service requests
2. **Test Mechanic Flow**: Switch to "Mechanic View" to see invitations
3. **Complete Flow**: Go through the entire booking process

## Security Features

- Authentication required for all endpoints
- User role validation (users can only create requests, mechanics can only respond)
- Rate limiting on invitation creation
- Secure invitation expiration (10 minutes default)

## Future Enhancements

- Push notifications for real-time updates
- SMS integration for urgent requests
- Payment processing integration
- Mechanic availability scheduling
- Customer rating and review system
- Advanced matching algorithms
- Multi-language support

## Troubleshooting

### Common Issues

1. **No mechanics found**: Check location services and radius settings
2. **Invitation expired**: Increase expiration time or implement auto-refresh
3. **Status not updating**: Check polling intervals and API responses
4. **Location errors**: Verify GPS permissions and coordinate format

### Debug Endpoints

- `/api/debug/employees`: List all mechanics and their locations
- `/api/location/nearby`: Test location-based search
- `/api/invitations`: Check invitation status

## API Rate Limits

- Invitation creation: 5 per minute per user
- Status polling: 12 per minute per user
- Mechanic responses: 10 per minute per mechanic

## Performance Considerations

- Database indexes on location, status, and timestamps
- Pagination for large invitation lists
- Caching for frequently accessed data
- Background job processing for notifications
