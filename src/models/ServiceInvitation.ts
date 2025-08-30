import mongoose from 'mongoose';

export interface IServiceInvitation extends mongoose.Document {
  _id: string;
  userId: mongoose.Types.ObjectId; // User who created the invitation
  mechanicId: mongoose.Types.ObjectId; // Mechanic/admin being invited
  serviceRequestId?: mongoose.Types.ObjectId; // Optional service request
  serviceDetails: {
    type: 'battery' | 'tires' | 'towing' | 'lockout' | 'engine' | 'brakes' | 'electrical' | 'other';
    description: string;
    urgency: 'low' | 'medium' | 'high' | 'emergency';
    location: {
      latitude: number;
      longitude: number;
      address: string;
      landmark?: string;
    };
  };
  vehicleDetails?: {
    make: string;
    model: string;
    year: number;
    color: string;
    licensePlate: string;
  };
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
  response?: {
    message?: string;
    estimatedArrival?: number; // minutes
    estimatedCost?: number;
    respondedAt: Date;
  };
  timeline: {
    sentAt: Date;
    expiresAt: Date;
    respondedAt?: Date;
    acceptedAt?: Date;
    rejectedAt?: Date;
  };
  metadata: {
    distance: number; // Distance from user to mechanic
    mechanicRank: number; // Priority rank (1 = nearest)
    fallbackOptions?: mongoose.Types.ObjectId[]; // Other mechanics in order
  };
  createdAt: Date;
  updatedAt: Date;
}

const serviceInvitationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  mechanicId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  serviceRequestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ServiceRequest',
  },
  serviceDetails: {
    type: {
      type: String,
      enum: ['battery', 'tires', 'towing', 'lockout', 'engine', 'brakes', 'electrical', 'other'],
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    urgency: {
      type: String,
      enum: ['low', 'medium', 'high', 'emergency'],
      default: 'medium',
    },
    location: {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      address: { type: String, required: true },
      landmark: String,
    },
  },
  vehicleDetails: {
    make: { type: String, default: 'Unknown' },
    model: { type: String, default: 'Unknown' },
    year: { type: Number, default: () => new Date().getFullYear() },
    color: { type: String, default: 'Unknown' },
    licensePlate: { type: String, default: 'Unknown' },
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'expired', 'cancelled'],
    default: 'pending',
  },
  response: {
    message: String,
    estimatedArrival: Number,
    estimatedCost: Number,
    respondedAt: Date,
  },
  timeline: {
    sentAt: { type: Date, default: Date.now },
    expiresAt: { 
      type: Date, 
      default: () => new Date(Date.now() + 10 * 60 * 1000) // 10 minutes
    },
    respondedAt: Date,
    acceptedAt: Date,
    rejectedAt: Date,
  },
  metadata: {
    distance: { type: Number, required: true },
    mechanicRank: { type: Number, required: true },
    fallbackOptions: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
  },
}, {
  timestamps: true,
});

// Indexes for efficient queries
serviceInvitationSchema.index({ userId: 1, status: 1 });
serviceInvitationSchema.index({ mechanicId: 1, status: 1 });
serviceInvitationSchema.index({ status: 1, 'timeline.expiresAt': 1 });
serviceInvitationSchema.index({ 'serviceDetails.location.latitude': 1, 'serviceDetails.location.longitude': 1 });

// Auto-expire invitations
serviceInvitationSchema.index({ 'timeline.expiresAt': 1 }, { expireAfterSeconds: 0 });

export const ServiceInvitation = mongoose.models.ServiceInvitation || 
  mongoose.model<IServiceInvitation>('ServiceInvitation', serviceInvitationSchema);