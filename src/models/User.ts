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
    latitude: number;
    longitude: number;
    address?: string;
    isOnline?: boolean; // For real-time tracking
    lastUpdated?: Date;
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
  };
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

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
    ref: 'User', // References the admin user who owns the shop
    required: function(this: IUser) { return this.role === 'mechanic'; }
  },
  shopName: {
    type: String,
    required: function(this: IUser) { return this.role === 'admin'; }
  },
  location: {
    latitude: {
      type: Number,
      required: function(this: IUser) { 
        return this.role === 'admin' || this.role === 'mechanic'; 
      },
      validate: {
        validator: function(v: number) {
          return v == null || (v >= -90 && v <= 90);
        },
        message: 'Latitude must be between -90 and 90 degrees'
      }
    },
    longitude: {
      type: Number,
      required: function(this: IUser) { 
        return this.role === 'admin' || this.role === 'mechanic'; 
      },
      validate: {
        validator: function(v: number) {
          return v == null || (v >= -180 && v <= 180);
        },
        message: 'Longitude must be between -180 and 180 degrees'
      }
    },
    address: String,
    isOnline: { type: Boolean, default: false },
    lastUpdated: { type: Date, default: Date.now }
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
  },
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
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

export const User = mongoose.models.User || mongoose.model<IUser>('User', userSchema);