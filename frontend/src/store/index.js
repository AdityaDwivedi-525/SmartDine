import { configureStore } from '@reduxjs/toolkit'
import appReducer from './appSlice.js'
import authReducer from './authSlice.js'

const store = configureStore({
  reducer: {
    app: appReducer,
    auth: authReducer,
  },
})

export default store
