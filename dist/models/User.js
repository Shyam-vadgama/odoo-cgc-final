"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const locationSchema = new mongoose_1.default.Schema({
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
const userSchema = new mongoose_1.default.Schema({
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
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Shop', // References the shop document
        required: function () { return this.role === 'mechanic'; }
    },
    shopName: {
        type: String,
        required: function () { return this.role === 'admin'; }
    },
    location: {
        type: locationSchema,
        required: function () {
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
        transform: function (doc, ret) {
            delete ret.password;
            return ret;
        }
    }
});
// Hash password before saving
userSchema.pre('save', async function (next) {
    if (!this.isModified('password'))
        return next();
    try {
        const salt = await bcryptjs_1.default.genSalt(12);
        this.password = await bcryptjs_1.default.hash(this.password, salt);
        next();
    }
    catch (error) {
        next(error);
    }
});
// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcryptjs_1.default.compare(candidatePassword, this.password);
};
// Add a 2dsphere index for geospatial queries
userSchema.index({ location: '2dsphere' });
exports.User = mongoose_1.default.models.User || mongoose_1.default.model('User', userSchema);
