import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends mongoose.Document {
  _id: string;
  email: string;
  password: string;
  name: string;
  phone?: string;
  role: 'user' | 'mechanic' | 'admin';
  isActive: boolean;
  shopId?: mongoose.Types.ObjectId; // For mechanics - which shop they belong to
  shopName?: string; // For admins - their shop name
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
    address?: string;
  };
  profile: {
    avatar?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    specialties?: string[]; // For mechanics
    rating?: number; // For mechanics and admins
    completedJobs?: number; // For mechanics and admins
    yearsExperience?: number; // For mechanics
    responseTime?: number; // Average response time in minutes
    reliability?: number; // Reliability score 0-10
    selectedMechanicId?: string; // For users - their selected mechanic
  };
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const locationSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['Point'],
    default: 'Point',
  },
  coordinates: {
    type: [Number], // [longitude, latitude]
    required: true,
  },
  address: { type: String },
}, { _id: false });

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },
  phone: {
    type: String,
    trim: true,
  },
  role: {
    type: String,
    enum: ['user', 'mechanic', 'admin'],
    default: 'user',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Shop', // References the shop document
    required: function(this: IUser) { return this.role === 'mechanic'; }
  },
  shopName: {
    type: String,
    required: function(this: IUser) { return this.role === 'admin'; }
  },
  location: {
    type: locationSchema,
    required: function(this: IUser) { 
      return this.role === 'admin' || this.role === 'mechanic'; 
    },
  },
  profile: {
    avatar: String,
    address: String,
    city: String,
    state: String,
    zipCode: String,
    specialties: [String], // For mechanics
    rating: { type: Number, default: 0 }, // For mechanics and admins
    completedJobs: { type: Number, default: 0 }, // For mechanics and admins
    yearsExperience: { type: Number, default: 0 }, // For mechanics
    responseTime: { type: Number, default: 30 }, // Average response time in minutes
    reliability: { type: Number, default: 5 }, // Reliability score 0-10
    selectedMechanicId: { type: String }, // For users - their selected mechanic
  },
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret: any) {
      delete ret.password;
      return ret;
    }
  }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error: any) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Add a 2dsphere index for geospatial queries
userSchema.index({ location: '2dsphere' });

export const User = mongoose.models.User || mongoose.model<IUser>('User', userSchema);