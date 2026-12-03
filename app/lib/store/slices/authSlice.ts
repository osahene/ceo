import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { authApi, type SessionUser } from "../../authApi";

/**
 * Who is signed in - for display only. The real session is the httpOnly
 * cookie held by the BFF; this state just remembers the name and email so
 * the console can render offline.
 */
interface AuthState {
  first_name: string | null;
  last_name: string | null;
  email: string;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  first_name: null,
  last_name: null,
  email: "",
  isAuthenticated: false,
  loading: false,
  error: null,
};

export const loginUser = createAsyncThunk<SessionUser, { email: string; password: string }, { rejectValue: string }>(
  "auth/login",
  async ({ email, password }, { rejectWithValue }) => {
    try {
      return (await authApi.login(email, password)).user;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : "Sign-in failed.");
    }
  }
);

export const logoutUser = createAsyncThunk("auth/logout", async () => {
  await authApi.logout();
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<SessionUser>) {
      state.first_name = action.payload.first_name;
      state.last_name = action.payload.last_name;
      state.email = action.payload.email;
      state.isAuthenticated = true;
    },
    logout() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        authSlice.caseReducers.setUser(state, action);
        state.loading = false;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Sign-in failed.";
      })
      .addCase(logoutUser.fulfilled, () => initialState);
  },
});

export const { logout, setUser } = authSlice.actions;
export default authSlice.reducer;
