import { createContext, useContext, useState, useEffect, useRef } from "react";
import { api } from "../services/api";
import { supabase } from "../services/supabaseClient";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [connectedStudents, setConnectedStudents] = useState([]);
  const [activeStudent, setActiveStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const isSigningUpRef = useRef(false);

  // Helper to load parent's children
  const loadParentData = async (email) => {
    try {
      const students = await api.students.getByParentEmail(email);
      setConnectedStudents(students);
      if (students.length > 0) {
        // Set first student as active by default
        setActiveStudent(students[0]);
      } else {
        setActiveStudent(null);
      }
    } catch (err) {
      console.error("Failed to load connected students:", err);
    }
  };

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (isSigningUpRef.current) {
        // Skip automatic login sync during registration flow
        return;
      }
      if (session && session.user) {
        try {
          // Sync with database profile
          const dbUser = await api.auth.login(session.access_token, session.user);
          setCurrentUser(dbUser);
          if (dbUser.role === "parent") {
            await loadParentData(dbUser.email);
          } else {
            setConnectedStudents([]);
            setActiveStudent(null);
          }
        } catch (err) {
          console.error("Supabase session sync failed:", err);
          setCurrentUser(null);
          await supabase.auth.signOut().catch(() => {});
        }
      } else {
        setCurrentUser(null);
        setConnectedStudents([]);
        setActiveStudent(null);
      }
      setLoading(false);
    });

    return () => {
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, []);

  const login = async (email, password, role) => {
    setLoading(true);
    setError(null);
    try {
      let sessionToken;
      let dbUser;
      
      // 1. Sign in with email and password via Supabase Auth
      const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
      if (authErr) {
        throw authErr;
      }
      
      sessionToken = data.session.access_token;
      
      // 2. Fetch/Sync profile and verify role matches
      dbUser = await api.auth.login(sessionToken, data.user, role);
      
      setCurrentUser(dbUser);
      if (dbUser.role === "parent") {
        await loadParentData(dbUser.email);
      } else {
        setConnectedStudents([]);
        setActiveStudent(null);
      }

      // Cache password in localStorage as a backup
      localStorage.setItem(`parent_password_${email.toLowerCase()}`, password);
      
      // Update database users table with plain password if table supports it
      if (dbUser && dbUser.user_id && supabase) {
        try {
          await supabase
            .from("users")
            .update({ plain_password: password })
            .eq("user_id", dbUser.user_id);
        } catch (dbErr) {
          console.warn("Could not sync password to users table (column might not exist yet):", dbErr);
        }
      }

      return dbUser;
    } catch (err) {
      setError(err.message);
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signup = async (email, password) => {
    setLoading(true);
    setError(null);
    isSigningUpRef.current = true;
    try {
      let sessionToken;
      let dbUser;
      
      // 1. Register with email and password via Supabase Auth
      const { data, error: authErr } = await supabase.auth.signUp({ email, password });
      if (authErr) {
        throw authErr;
      }
      
      if (!data.session) {
        // Email confirmation might be required depending on Supabase project settings
        throw new Error("Registration submitted! Please check your email inbox to confirm your account before logging in.");
      }
      
      sessionToken = data.session.access_token;
      
      // 2. Sync profile
      dbUser = await api.auth.signup(sessionToken, data.user);
      
      setCurrentUser(dbUser);
      if (dbUser.role === "parent") {
        await loadParentData(dbUser.email);
      }

      // Cache password in localStorage as a backup
      localStorage.setItem(`parent_password_${email.toLowerCase()}`, password);
      
      // Update database users table with plain password if table supports it
      if (dbUser && dbUser.user_id && supabase) {
        try {
          await supabase
            .from("users")
            .update({ plain_password: password })
            .eq("user_id", dbUser.user_id);
        } catch (dbErr) {
          console.warn("Could not sync password to users table (column might not exist yet):", dbErr);
        }
      }

      return dbUser;
    } catch (err) {
      setError(err.message);
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      throw err;
    } finally {
      isSigningUpRef.current = false;
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
      await api.auth.logout();
      setCurrentUser(null);
      setConnectedStudents([]);
      setActiveStudent(null);
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const selectActiveStudent = (studentId) => {
    const student = connectedStudents.find(s => s.student_id === parseInt(studentId));
    if (student) {
      setActiveStudent(student);
    }
  };

  const refreshActiveStudent = async () => {
    if (activeStudent && currentUser && currentUser.role === "parent") {
      const students = await api.students.getByParentEmail(currentUser.email);
      setConnectedStudents(students);
      const updated = students.find(s => s.student_id === activeStudent.student_id);
      if (updated) {
        setActiveStudent(updated);
      }
    }
  };

  const resetPassword = async (email) => {
    setError(null);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      });
      if (resetErr) {
        throw resetErr;
      }
      return { success: true, message: `Password reset verification email dispatched to ${email}.` };
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const updatePassword = async (newPassword) => {
    setError(null);
    try {
      const { data, error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        throw updateErr;
      }
      
      // Update plain_password in public.users table if user matches
      if (data.user) {
        await supabase
          .from("users")
          .update({ plain_password: newPassword })
          .eq("firebase_uid", data.user.id);
      }
      
      return { success: true, message: "Your password has been successfully updated." };
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const value = {
    currentUser,
    connectedStudents,
    activeStudent,
    loading,
    error,
    login,
    signup,
    logout,
    resetPassword,
    updatePassword,
    selectActiveStudent,
    refreshActiveStudent
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
