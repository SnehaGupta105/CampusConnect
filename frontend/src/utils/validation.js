
import { z } from 'zod'

const strongPassword = z
  .string()
  .min(8, 'Must be at least 8 characters')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/\d/, 'Add a number')
  .regex(/[^\w\s]/, 'Add a special character')

const phoneRegex = /^\+?[0-9]{7,15}$/

// Empty dropdown values should become undefined, not 0
const optionalId = z.preprocess(
  (value) =>
    value === '' || value === null || value === undefined
      ? undefined
      : value,
  z.coerce.number().int().positive().optional()
)

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address'),
})

export const resetPasswordSchema = z
  .object({
    new_password: strongPassword,
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

// Registration Step 1
export const step1Schema = z
  .object({
    full_name: z.string().min(2, 'Enter your full name').max(150),
    
email: z
  .string()
  .email('Enter a valid email address')
  .refine(
    (email) => {
      const blockedDomains = [
        'gmail.com',
        'yahoo.com',
        'yahoo.in',
        'outlook.com',
        'hotmail.com',
        'icloud.com',
      ]

      const domain = email.toLowerCase().split('@')[1]

      return !blockedDomains.includes(domain)
    },
    {
      message: 'Please enter your official college email address.',
    }
  ),

    phone: z.string().regex(phoneRegex, 'Enter a valid phone number'),
    password: strongPassword,
    confirm_password: z.string(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

// Registration Step 2
export const step2Schema = z.object({
  college: z.coerce.number({ error: 'Select your college' })
    .int()
    .positive('Select your college'),
  department: optionalId,
  course: z.string().max(100).optional().or(z.literal('')),
  id_number: z.string().min(1, 'Student/Employee ID is required').max(50),
  year_or_semester: z.string().max(20).optional().or(z.literal('')),
})

// Registration Step 3
export const step3Schema = z
  .object({
    is_hostel_resident: z.boolean(),
    hostel: optionalId,
    room: optionalId,
  })
  .refine(
    (data) => !data.is_hostel_resident || !!data.hostel,
    {
      message: 'Select your hostel',
      path: ['hostel'],
    }
  )

// Registration Step 4
export const step4Schema = z.object({
  account_type: z.string().min(1, 'Select an account type'),
})

export const STEP_FIELDS = {
  1: ['full_name', 'email', 'phone', 'password', 'confirm_password'],
  2: ['college', 'department', 'course', 'id_number', 'year_or_semester'],
  3: ['is_hostel_resident', 'hostel', 'room'],
  4: ['account_type'],
}

// Full Registration Schema
export const registerSchema = z
  .object({
    full_name: z.string().min(2, 'Enter your full name').max(150),
    
email: z
  .string()
  .email('Enter a valid email address')
  .refine(
    (email) => {
      const blockedDomains = [
        'gmail.com',
        'yahoo.com',
        'yahoo.in',
        'outlook.com',
        'hotmail.com',
        'icloud.com',
      ]

      const domain = email.toLowerCase().trim().split('@')[1]

      return !blockedDomains.includes(domain)
    },
    {
      message: 'Please enter your official college email address.',
    }
  ),

    phone: z.string().regex(phoneRegex, 'Enter a valid phone number'),
    password: strongPassword,
    confirm_password: z.string(),

    college: z.coerce.number({ error: 'Select your college' })
      .int()
      .positive('Select your college'),

    department: optionalId,
    course: z.string().max(100).optional().or(z.literal('')),
    id_number: z.string().min(1, 'Student/Employee ID is required').max(50),
    year_or_semester: z.string().max(20).optional().or(z.literal('')),

    is_hostel_resident: z.boolean(),
    hostel: optionalId,
    room: optionalId,

    account_type: z.string().min(1, 'Select an account type'),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })
  .refine(
    (data) => !data.is_hostel_resident || !!data.hostel,
    {
      message: 'Select your hostel',
      path: ['hostel'],
    }
  )
  .refine(
    (data) => data.account_type !== 'student' || !!data.department,
    {
      message: 'Department is required for students',
      path: ['department'],
    }
  )
  .refine(
    (data) => data.account_type !== 'student' || !!data.course,
    {
      message: 'Course is required for students',
      path: ['course'],
    }
  )
  .refine(
    (data) => data.account_type !== 'student' || !!data.year_or_semester,
    {
      message: 'Year/Semester is required for students',
      path: ['year_or_semester'],
    }
  )
