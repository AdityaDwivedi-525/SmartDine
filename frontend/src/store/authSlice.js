import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage, getFieldErrors } from '../services/api.js'
import {
  getCurrentUserRequest,
  loginRequest,
  logoutRequest,
  registerOwnerRequest,
} from '../services/authService.js'

const initialState = {
  user: null,
  restaurant: null,
  isAuthenticated: false,
  isInitialized: false,
  isLoading: false,
  isLoggingOut: false,
  error: null,
  fieldErrors: {},
}

export const restoreSession = createAsyncThunk(
  'auth/restoreSession',
  async (_, { rejectWithValue }) => {
    try {
      const data = await getCurrentUserRequest()
      return { user: data.user, restaurant: data.restaurant }
    } catch (error) {
      return rejectWithValue({
        status: error?.response?.status ?? null,
        message: getErrorMessage(error, 'Session expired'),
      })
    }
  },
)

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      const data = await loginRequest(credentials)
      return { user: data.user, restaurant: data.restaurant }
    } catch (error) {
      return rejectWithValue({
        status: error?.response?.status ?? null,
        message: getErrorMessage(error, 'Unable to sign in. Please try again.'),
        fieldErrors: getFieldErrors(error),
      })
    }
  },
)

export const registerOwner = createAsyncThunk(
  'auth/registerOwner',
  async (payload, { rejectWithValue }) => {
    try {
      const data = await registerOwnerRequest(payload)
      return { user: data.user, restaurant: data.restaurant }
    } catch (error) {
      return rejectWithValue({
        status: error?.response?.status ?? null,
        message: getErrorMessage(
          error,
          'Unable to create restaurant account. Please check your details.',
        ),
        fieldErrors: getFieldErrors(error),
      })
    }
  },
)

export const logoutUser = createAsyncThunk(
  'auth/logoutUser',
  async (_, { rejectWithValue }) => {
    try {
      await logoutRequest()
      return true
    } catch (error) {
      return rejectWithValue({
        message: getErrorMessage(error, 'Unable to sign out right now.'),
      })
    }
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearAuthError(state) {
      state.error = null
      state.fieldErrors = {}
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.user = action.payload.user
        state.restaurant = action.payload.restaurant
        state.isAuthenticated = true
        state.isInitialized = true
        state.error = null
      })
      .addCase(restoreSession.rejected, (state) => {
        state.user = null
        state.restaurant = null
        state.isAuthenticated = false
        state.isInitialized = true
      })

      .addCase(loginUser.pending, (state) => {
        state.isLoading = true
        state.error = null
        state.fieldErrors = {}
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false
        state.isInitialized = true
        state.isAuthenticated = true
        state.user = action.payload.user
        state.restaurant = action.payload.restaurant
        state.error = null
        state.fieldErrors = {}
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false
        state.isAuthenticated = false
        state.error = action.payload?.message || 'Unable to sign in.'
        state.fieldErrors = action.payload?.fieldErrors || {}
      })

      .addCase(registerOwner.pending, (state) => {
        state.isLoading = true
        state.error = null
        state.fieldErrors = {}
      })
      .addCase(registerOwner.fulfilled, (state, action) => {
        state.isLoading = false
        state.isInitialized = true
        state.isAuthenticated = true
        state.user = action.payload.user
        state.restaurant = action.payload.restaurant
        state.error = null
        state.fieldErrors = {}
      })
      .addCase(registerOwner.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload?.message || 'Registration failed.'
        state.fieldErrors = action.payload?.fieldErrors || {}
      })

      .addCase(logoutUser.pending, (state) => {
        state.isLoggingOut = true
        state.error = null
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.isLoggingOut = false
        state.user = null
        state.restaurant = null
        state.isAuthenticated = false
        state.fieldErrors = {}
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.isLoggingOut = false
        state.error = action.payload?.message || 'Unable to sign out.'
      })
  },
})

export const { clearAuthError } = authSlice.actions
export default authSlice.reducer
