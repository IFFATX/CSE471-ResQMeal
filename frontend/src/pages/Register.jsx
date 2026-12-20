
import { useState } from 'react'
import { Link } from 'react-router-dom'

const API_BASE = import.meta.env.VITE_API_URL || ''

function Register() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: '',
    password: '',
    confirmPassword: '',
  })

  const [agreeTerms, setAgreeTerms] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')

  // Password visibility
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  // Handle registration
  const handleSubmit = async (e) => {
    e.preventDefault()

    setMessage('')
    setMessageType('')

    // Check password match
    if (formData.password !== formData.confirmPassword) {
      setMessage('Passwords do not match.')
      setMessageType('error')
      return
    }

    // Check terms
    if (!agreeTerms) {
      setMessage('Please accept the Terms and Conditions.')
      setMessageType('error')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        `${API_BASE}/api/auth/register`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: formData.name.trim(),
            email: formData.email.trim(),
            phone: formData.phone.trim(),
            password: formData.password,
            role: formData.role,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed.')
      }

      setMessage('Account created successfully! Welcome to ResQMeal.')
      setMessageType('success')

      // Reset form
      setFormData({
        name: '',
        email: '',
        phone: '',
        role: '',
        password: '',
        confirmPassword: '',
      })

      setAgreeTerms(false)
      setShowPassword(false)
      setShowConfirmPassword(false)

    } catch (error) {
      setMessage(
        error.message || 'Unable to connect to the server. Please try again.'
      )
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full px-4 py-3 rounded-xl border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] text-gray-700 dark:text-[#E0E6DF] placeholder:text-gray-400 dark:placeholder:text-[#A8B5A9] outline-none focus:ring-2 focus:ring-[#6B8F71]'

  return (
    <div className="min-h-screen bg-[#F3EBDD] dark:bg-[#171D19] flex items-center justify-center px-4 py-10 transition-colors duration-300">

      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] shadow-xl rounded-3xl w-full max-w-lg p-8 sm:p-10 transition-colors duration-300">

        {/* Logo and Heading */}
        <div className="text-center mb-8">

          <div className="text-5xl mb-3">
            🌱
          </div>

          <h1 className="text-4xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
            Join ResQMeal
          </h1>

          <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-2">
            Create your account and make a difference.
          </p>

        </div>

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Full Name */}
          <div>
            <label className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2">
              Full Name
            </label>

            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your full name"
              autoComplete="name"
              className={inputClass}
              required
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2">
              Email Address
            </label>

            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email address"
              autoComplete="email"
              className={inputClass}
              required
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2">
              Phone Number
            </label>

            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="Enter your phone number"
              autoComplete="tel"
              className={inputClass}
              required
            />
          </div>

          {/* Account Type */}
          <div>
            <label className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2">
              Register As
            </label>

            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className={inputClass}
              required
            >
              <option value="" disabled className="dark:bg-[#293A30] dark:text-[#A8B5A9]">
                Select your account type
              </option>

              <option value="donor" className="dark:bg-[#293A30] dark:text-[#E0E6DF]">Donor</option>
              <option value="ngo" className="dark:bg-[#293A30] dark:text-[#E0E6DF]">NGO</option>
              <option value="volunteer" className="dark:bg-[#293A30] dark:text-[#E0E6DF]">Volunteer</option>
            </select>
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2">
              Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Create a password"
                autoComplete="new-password"
                className={`${inputClass} pr-16`}
                required
                minLength={8}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#237A45] dark:text-[#A5D6A7] hover:text-[#195D34]"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2">
              Confirm Password
            </label>

            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Confirm your password"
                autoComplete="new-password"
                className={`${inputClass} pr-16`}
                required
                minLength={8}
              />

              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#237A45] dark:text-[#A5D6A7] hover:text-[#195D34]"
              >
                {showConfirmPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {/* Terms and Conditions */}
          <div className="flex items-start gap-3 text-sm text-[#625E54] dark:text-[#A8B5A9]">

            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="mt-1 accent-[#237A45]"
              required
            />

            <p>
              I agree to the Terms and Conditions and Privacy Policy.
            </p>

          </div>

          {/* Success / Error Message */}
          {message && (
            <div
              role="alert"
              className={`p-3 rounded-xl text-sm text-center ${
                messageType === 'success'
                  ? 'bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-800'
                  : 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
              }`}
            >
              {message}
            </div>
          )}

          {/* Register Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#237A45] dark:bg-[#39834D] text-white py-3 rounded-xl font-semibold text-lg hover:bg-[#195D34] dark:hover:bg-[#4B9A5E] transition duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>

        </form>

        {/* Login Link */}
        <p className="text-center text-sm text-[#7A756A] dark:text-[#A8B5A9] mt-7">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-[#237A45] dark:text-[#A5D6A7] font-semibold hover:underline"
          >
            Login here
          </Link>
        </p>

        {/* Back to Home */}
        <div className="text-center mt-5">
          <Link
            to="/"
            className="text-sm text-[#8B8170] dark:text-[#A8B5A9] hover:text-[#237A45] dark:hover:text-[#A5D6A7]"
          >
            ← Back to Home
          </Link>
        </div>

      </div>

    </div>
  )
}

export default Register
