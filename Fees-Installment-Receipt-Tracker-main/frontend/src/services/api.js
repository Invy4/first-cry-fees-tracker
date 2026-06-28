import { supabase } from "./supabaseClient";
import { generateReceiptPDF, generateReportPDF } from "../utils/pdfGenerator";

export const api = {
  // --- Auth Services ---
  auth: {
    login: async (sessionToken, userObj, expectedRole) => {
      let email;
      let uid;
      
      if (userObj) {
        email = userObj.email;
        uid = userObj.id;
      } else {
        // Fallback: Retrieve user session from Supabase
        const { data: { user }, error: authErr } = await supabase.auth.getUser();
        if (authErr || !user) {
          throw new Error(authErr?.message || "Invalid Supabase session.");
        }
        email = user.email;
        uid = user.id;
      }
      
      // Fetch user profile from database
      let dbUser = null;
      
      // 1. Query by firebase_uid
      const { data: users, error } = await supabase
        .from("users")
        .select("*")
        .eq("firebase_uid", uid);
        
      if (error) throw error;
      dbUser = users && users.length > 0 ? users[0] : null;
      
      // 2. Fallback: query by email if not found by firebase_uid (Self-healing link)
      if (!dbUser && email) {
        const { data: emailUsers, error: emailErr } = await supabase
          .from("users")
          .select("*")
          .ilike("email", email.trim());
          
        if (emailErr) throw emailErr;
        
        if (emailUsers && emailUsers.length > 0) {
          dbUser = emailUsers[0];
          
          // Link the database user row to the new auth user ID
          const { error: updateErr } = await supabase
            .from("users")
            .update({ firebase_uid: uid })
            .eq("user_id", dbUser.user_id);
              
          if (updateErr) {
            console.warn("Failed to auto-link firebase_uid:", updateErr);
          } else {
            dbUser.firebase_uid = uid;
            console.log("Successfully auto-linked user profile to auth UUID:", uid);
          }
        }
      }
      
      if (!dbUser) {
        // Auto-create admin profile if it is the target admin email
        if (email.toLowerCase() === "bogamhari137@gmail.com") {
          const { data: newUser, error: insertErr } = await supabase
            .from("users")
            .insert({ email: email.toLowerCase(), role: "admin", firebase_uid: uid })
            .select("*")
            .single();
          if (insertErr) throw insertErr;
          dbUser = newUser;
        } else {
          throw new Error("User profile is not registered in the school database.");
        }
      }
      
      // Validate expected role if requested
      if (expectedRole && dbUser.role !== expectedRole) {
        throw new Error(`Unauthorized role. Expected '${expectedRole}' but found '${dbUser.role}'.`);
      }
      
      localStorage.setItem("session_user", JSON.stringify(dbUser));
      return dbUser;
    },

    signup: async (sessionToken, userObj) => {
      let email;
      let uid;
      
      if (userObj) {
        email = userObj.email;
        uid = userObj.id;
      } else {
        // Live Flow: Retrieve signed up user
        const { data: { user }, error: authErr } = await supabase.auth.getUser();
        if (authErr || !user) {
          throw new Error(authErr?.message || "Invalid sign up session.");
        }
        email = user.email;
        uid = user.id;
      }
      
      // Wait for trigger to sync or fetch profile by firebase_uid to tolerate duplicates
      const { data: users, error } = await supabase
        .from("users")
        .select("*")
        .eq("firebase_uid", uid);
      const dbUser = users && users.length > 0 ? users[0] : null;
        
      if (error || !dbUser) {
        throw new Error(error?.message || "Signup failed: Parent email is not pre-registered by school administration.");
      }
      
      localStorage.setItem("session_user", JSON.stringify(dbUser));
      return dbUser;
    },

    logout: async () => {
      localStorage.removeItem("session_user");
      return true;
    },

    getCurrentUser: () => {
      const stored = localStorage.getItem("session_user");
      return stored ? JSON.parse(stored) : null;
    },

    resetPassword: async (email) => {
      // Handled directly inside AuthContext.jsx
      return { success: true, message: `Simulated password reset email sent to ${email}.` };
    }
  },

  // --- Students Services ---
  students: {
    getAll: async () => {
      // Query the helper postgres view
      const { data, error } = await supabase
        .from("student_fee_details_view")
        .select("*")
        .order("student_id", { ascending: false });
        
      if (error) throw error;
      
      // Map to shape expected by components
      return (data || []).map(student => ({
        ...student,
        feeDetails: student.fee_id ? {
          fee_id: student.fee_id,
          student_id: student.student_id,
          admission_fee: student.admission_fee,
          admission_fee_paid: student.admission_fee_paid,
          admission_fee_remaining: student.admission_fee_remaining,
          term_fee: student.term_fee,
          term_fee_paid: student.term_fee_paid,
          term_fee_remaining: student.term_fee_remaining,
          daycare_fee: student.daycare_fee,
          daycare_fee_paid: student.daycare_fee_paid,
          daycare_fee_remaining: student.daycare_fee_remaining,
          total_fee: student.total_fee,
          paid_amount: student.paid_amount,
          pending_amount: student.pending_amount,
          due_date: student.due_date,
          status: student.fee_status
        } : null
      }));
    },

    getById: async (id) => {
      // Query view for student basic + fee info
      const { data: student, error: sErr } = await supabase
        .from("student_fee_details_view")
        .select("*")
        .eq("student_id", id)
        .single();
        
      if (sErr) throw sErr;
      
      // Query installments
      const { data: installments, error: iErr } = await supabase
        .from("installments")
        .select("*")
        .eq("fee_id", student.fee_id)
        .order("installment_number");
        
      if (iErr) throw iErr;
      
      // Query receipts
      const { data: receipts, error: rErr } = await supabase
        .from("receipts")
        .select("*")
        .eq("student_id", id)
        .order("payment_date", { ascending: false })
        .order("receipt_id", { ascending: false });
        
      if (rErr) throw rErr;

      // Query parent password from users table if available
      let parentPassword = "********";
      if (student.parent_email) {
        try {
          const { data: users } = await supabase
            .from("users")
            .select("plain_password")
            .ilike("email", student.parent_email);
          const userData = users && users.length > 0 ? users.find(u => u.plain_password !== null) || users[0] : null;
          if (userData && userData.plain_password) {
            parentPassword = userData.plain_password;
          }
        } catch (passErr) {
          console.warn("Failed to fetch plain_password from database:", passErr);
        }
      }
      
      // Dynamic status calculator for unpaid overdue installments
      const today = new Date().toISOString().split("T")[0];
      const mappedInstallments = (installments || []).map(inst => {
        let status = inst.status;
        if (status !== "paid" && inst.due_date < today) {
          status = "overdue";
        }
        return { ...inst, status };
      });
      
      return {
        ...student,
        parentPassword,
        feeDetails: student.fee_id ? {
          fee_id: student.fee_id,
          student_id: student.student_id,
          admission_fee: student.admission_fee,
          admission_fee_paid: student.admission_fee_paid,
          admission_fee_remaining: student.admission_fee_remaining,
          term_fee: student.term_fee,
          term_fee_paid: student.term_fee_paid,
          term_fee_remaining: student.term_fee_remaining,
          daycare_fee: student.daycare_fee,
          daycare_fee_paid: student.daycare_fee_paid,
          daycare_fee_remaining: student.daycare_fee_remaining,
          total_fee: student.total_fee,
          paid_amount: student.paid_amount,
          pending_amount: student.pending_amount,
          due_date: student.due_date,
          status: student.fee_status
        } : null,
        installments: mappedInstallments,
        receipts: receipts || []
      };
    },

    getByParentEmail: async (email) => {
      // Query all matching students
      const { data: students, error } = await supabase
        .from("student_fee_details_view")
        .select("*")
        .ilike("parent_email", email.trim())
        .order("student_id", { ascending: false });
        
      if (error) throw error;
      
      const results = [];
      const today = new Date().toISOString().split("T")[0];
      
      for (const s of (students || [])) {
        const { data: installments } = await supabase
          .from("installments")
          .select("*")
          .eq("fee_id", s.fee_id)
          .order("installment_number");
          
        const { data: receipts } = await supabase
          .from("receipts")
          .select("*")
          .eq("student_id", s.student_id)
          .order("payment_date", { ascending: false })
          .order("receipt_id", { ascending: false });
          
        const mappedInstallments = (installments || []).map(inst => {
          let status = inst.status;
          if (status !== "paid" && inst.due_date < today) {
            status = "overdue";
          }
          return { ...inst, status };
        });
        
        results.push({
          ...s,
          feeDetails: s.fee_id ? {
            fee_id: s.fee_id,
            student_id: s.student_id,
            admission_fee: s.admission_fee,
            admission_fee_paid: s.admission_fee_paid,
            admission_fee_remaining: s.admission_fee_remaining,
            term_fee: s.term_fee,
            term_fee_paid: s.term_fee_paid,
            term_fee_remaining: s.term_fee_remaining,
            daycare_fee: s.daycare_fee,
            daycare_fee_paid: s.daycare_fee_paid,
            daycare_fee_remaining: s.daycare_fee_remaining,
            total_fee: s.total_fee,
            paid_amount: s.paid_amount,
            pending_amount: s.pending_amount,
            due_date: s.due_date,
            status: s.fee_status
          } : null,
          installments: mappedInstallments,
          receipts: receipts || []
        });
      }
      
      return results;
    },

    create: async (studentData) => {
      const isPreK = ["nursery", "lkg/ukg"].includes(studentData.class.toLowerCase());
      const totalFee = parseFloat(studentData.admission_fee || 0) + parseFloat(studentData.term_fee || 0) + parseFloat(studentData.daycare_fee || 0);
      const initialPayment = isPreK ? Math.min(totalFee, 10000.00) : parseFloat(studentData.initial_payment || 0);

      // Call transaction SQL function create_student
      const { data, error } = await supabase.rpc("create_student", {
        p_student_name: studentData.student_name,
        p_parent_name: studentData.parent_name,
        p_parent_email: studentData.parent_email,
        p_parent_phone: studentData.parent_phone || null,
        p_class: studentData.class,
        p_admission_number: studentData.admission_number || `ADM-${Math.floor(Date.now() / 1000) % 10000}`,
        p_admission_date: studentData.admission_date || new Date().toISOString().split("T")[0],
        p_admission_fee: parseFloat(studentData.admission_fee || 0),
        p_term_fee: parseFloat(studentData.term_fee || 0),
        p_daycare_fee: parseFloat(studentData.daycare_fee || 0),
        p_initial_payment: initialPayment,
        p_due_date: studentData.due_date || new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString().split("T")[0],
        p_installments_count: parseInt(studentData.installments_count || 3)
      });
      
      if (error) throw error;

      if (isPreK && data && data.student_id) {
        try {
          const { data: feeData } = await supabase
            .from("fees")
            .select("fee_id, total_fee")
            .eq("student_id", data.student_id)
            .single();

          if (feeData) {
            const rem = Math.max(0.0, parseFloat(feeData.total_fee) - initialPayment);
            const inst2_amt = parseFloat((rem / 2).toFixed(2));
            const inst3_amt = parseFloat((rem - inst2_amt).toFixed(2));

            const admissionDate = new Date(studentData.admission_date || new Date());
            const addMonthsJS = (date, months) => {
              const d = new Date(date);
              d.setMonth(d.getMonth() + months);
              return d.toISOString().split("T")[0];
            };

            const due2 = addMonthsJS(admissionDate, 6);
            const due3 = addMonthsJS(admissionDate, 12);

            const preKInstallments = [
              {
                installment_number: 1,
                amount: initialPayment,
                due_date: studentData.admission_date || new Date().toISOString().split("T")[0],
                status: "paid"
              },
              {
                installment_number: 2,
                amount: inst2_amt,
                due_date: due2,
                status: "unpaid"
              },
              {
                installment_number: 3,
                amount: inst3_amt,
                due_date: due3,
                status: "unpaid"
              }
            ];

            await supabase.rpc("save_installments", {
              p_fee_id: feeData.fee_id,
              p_installments: preKInstallments
            });
          }
        } catch (e) {
          console.error("Failed to override Pre-K installments:", e);
        }
      }

      return data;
    },

    update: async (id, studentData) => {
      const updates = {};
      if (studentData.student_name !== undefined) updates.student_name = studentData.student_name;
      if (studentData.parent_name !== undefined) updates.parent_name = studentData.parent_name;
      if (studentData.parent_phone !== undefined) updates.parent_phone = studentData.parent_phone;
      if (studentData.class !== undefined) updates.class = studentData.class;
      if (studentData.status !== undefined) updates.status = studentData.status;
      
      if (studentData.parent_email !== undefined) {
        const parent_email = studentData.parent_email.trim().toLowerCase();
        updates.parent_email = parent_email;
        
        // Link to existing user if matched
        const { data: users } = await supabase
          .from("users")
          .select("user_id")
          .ilike("email", parent_email);
        const matchedUser = users && users.length > 0 ? users[0] : null;
          
        updates.user_id = matchedUser ? matchedUser.user_id : null;
      }
      
      if (Object.keys(updates).length > 0) {
        const { error } = await supabase
          .from("students")
          .update(updates)
          .eq("student_id", id);
          
        if (error) throw error;
      }
      
      // Update fee structures if changed
      if (studentData.admission_fee !== undefined || studentData.term_fee !== undefined || studentData.daycare_fee !== undefined) {
        const { data: currentFee } = await supabase
          .from("fees")
          .select("*")
          .eq("student_id", id)
          .single();
          
        const adm = studentData.admission_fee !== undefined ? parseFloat(studentData.admission_fee) : parseFloat(currentFee.admission_fee);
        const term = studentData.term_fee !== undefined ? parseFloat(studentData.term_fee) : parseFloat(currentFee.term_fee);
        const daycare = studentData.daycare_fee !== undefined ? parseFloat(studentData.daycare_fee) : parseFloat(currentFee.daycare_fee);
        
        const { error: feeErr } = await supabase.rpc("update_student_fees", {
          p_student_id: id,
          p_admission_fee: adm,
          p_term_fee: term,
          p_daycare_fee: daycare
        });
        
        if (feeErr) throw feeErr;
      }
      return { success: true, message: "Student record updated successfully." };
    },

    delete: async (id) => {
      // 1. Delete all receipts associated with this student
      const { error: receiptError } = await supabase
        .from("receipts")
        .delete()
        .eq("student_id", id);
      if (receiptError) throw receiptError;

      // 2. Delete the student record itself
      // This cascade-deletes the student's fees and installments via database foreign key definitions
      const { data, error } = await supabase
        .from("students")
        .delete()
        .eq("student_id", id)
        .select("*");
      if (error) throw error;
      return data;
    }
  },

  // --- Installments Services ---
  installments: {
    getByFeeId: async (studentId) => {
      // Query view / installments joined with fees
      const { data, error } = await supabase
        .from("installments")
        .select(`
          *,
          fees!inner (
            student_id
          )
        `)
        .eq("fees.student_id", studentId)
        .order("installment_number");
        
      if (error) throw error;
      
      const today = new Date().toISOString().split("T")[0];
      return (data || []).map(inst => {
        let status = inst.status;
        if (status !== "paid" && inst.due_date < today) {
          status = "overdue";
        }
        return {
          installment_id: inst.installment_id,
          fee_id: inst.fee_id,
          installment_number: inst.installment_number,
          amount: inst.amount,
          due_date: inst.due_date,
          payment_date: inst.payment_date,
          status
        };
      });
    },

    save: async (feeId, installments) => {
      // Call Postgres save_installments RPC
      const { data, error } = await supabase.rpc("save_installments", {
        p_fee_id: feeId,
        p_installments: installments
      });
      
      if (error) throw error;
      return data;
    }
  },

  // --- Payment & Receipts Services ---
  receipts: {
    getAll: async () => {
      // Query receipts joined with students parent_name and installments number
      const { data, error } = await supabase
        .from("receipts")
        .select(`
          *,
          students (
            parent_name,
            fees (
              pending_amount
            )
          ),
          installments (
            installment_number
          )
        `)
        .order("payment_date", { ascending: false })
        .order("receipt_id", { ascending: false });
        
      if (error) throw error;
      
      return (data || []).map(r => ({
        receipt_id: r.receipt_id,
        receipt_number: r.receipt_number,
        installment_id: r.installment_id,
        student_id: r.student_id,
        student_name: r.student_name,
        amount_paid: parseFloat(r.amount_paid),
        payment_date: r.payment_date,
        payment_method: r.payment_method,
        pdf_path: r.pdf_path,
        parent_name: r.students?.parent_name || "N/A",
        installment_number: r.installments?.installment_number || 1,
        remaining_balance: parseFloat(r.students?.fees?.pending_amount || 0)
      }));
    },

    logPayment: async (paymentData) => {
      const { data, error } = await supabase.rpc("log_payment", {
        p_student_id: paymentData.student_id,
        p_installment_id: paymentData.installment_id,
        p_amount_paid: parseFloat(paymentData.amount_paid),
        p_payment_date: paymentData.payment_date || new Date().toISOString().split("T")[0],
        p_payment_method: paymentData.payment_method || "bank_transfer"
      });
      
      if (error) throw error;
      return data;
    },

    download: async (receipt) => {
      // 1. Fetch student info
      const { data: student } = await supabase
        .from("students")
        .select("admission_number, parent_name")
        .eq("student_id", receipt.student_id)
        .single();
        
      // 2. Fetch installment details
      const { data: inst } = await supabase
        .from("installments")
        .select("installment_number, fee_id")
        .eq("installment_id", receipt.installment_id)
        .single();
        
      // 3. Fetch fees details
      const { data: fee } = await supabase
        .from("fees")
        .select("*")
        .eq("fee_id", inst.fee_id)
        .single();
        
      // 4. Fetch prior receipts to calculate category breakdown waterfall
      const { data: receipts } = await supabase
        .from("receipts")
        .select("amount_paid, receipt_id")
        .eq("student_id", receipt.student_id)
        .order("payment_date", { ascending: true })
        .order("receipt_id", { ascending: true });
        
      // Sum payments up to current receipt
      let cumulativePaid = 0.0;
      for (const pr of (receipts || [])) {
        cumulativePaid += parseFloat(pr.amount_paid);
        if (pr.receipt_id === receipt.receipt_id) {
          break;
        }
      }
      
      const prevPaid = cumulativePaid - parseFloat(receipt.amount_paid);
      
      // Waterfall allocation logic matching receipts.py
      const adm = parseFloat(fee.admission_fee);
      const trm = parseFloat(fee.term_fee);
      const day = parseFloat(fee.daycare_fee);
      
      const prevAdmAllocated = Math.min(prevPaid, adm);
      let remPrev = prevPaid - prevAdmAllocated;
      const prevTrmAllocated = Math.min(remPrev, trm);
      remPrev -= prevTrmAllocated;
      const prevDayAllocated = Math.min(remPrev, day);
      
      const currAdmAllocated = Math.min(cumulativePaid, adm);
      let remCurr = cumulativePaid - currAdmAllocated;
      const currTrmAllocated = Math.min(remCurr, trm);
      remCurr -= currTrmAllocated;
      const currDayAllocated = Math.min(remCurr, day);
      
      const categories = [];
      if (currAdmAllocated - prevAdmAllocated > 0) {
        categories.push("Admission Fee");
      }
      if (currTrmAllocated - prevTrmAllocated > 0) {
        categories.push("Term Fee");
      }
      if (currDayAllocated - prevDayAllocated > 0) {
        categories.push("Daycare Fee");
      }
      const feeCategory = categories.join(" & ") || "General Fee";
      
      generateReceiptPDF(
        receipt,
        student?.parent_name || "N/A",
        parseFloat(fee.pending_amount),
        feeCategory,
        student?.admission_number,
        inst?.installment_number
      );
    }
  },

  // --- Reports Services ---
  reports: {
    download: async (type, filename) => {
      // 1. Gather stats
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true });
        
      const { data: feesSummary } = await supabase
        .from("fees")
        .select("total_fee, paid_amount, pending_amount, admission_fee, admission_fee_paid, term_fee, term_fee_paid, daycare_fee, daycare_fee_paid");
        
      const todayStr = new Date().toISOString().split("T")[0];
      const { data: overdueData } = await supabase
        .from("installments")
        .select("amount")
        .neq("status", "paid")
        .lt("due_date", todayStr);
        
      let total_allocated = 0;
      let total_collected = 0;
      let total_pending = 0;
      let admission_allocated = 0;
      let admission_collected = 0;
      let term_allocated = 0;
      let term_collected = 0;
      let daycare_allocated = 0;
      let daycare_collected = 0;
      
      (feesSummary || []).forEach(f => {
        total_allocated += parseFloat(f.total_fee || 0);
        total_collected += parseFloat(f.paid_amount || 0);
        total_pending += parseFloat(f.pending_amount || 0);
        admission_allocated += parseFloat(f.admission_fee || 0);
        admission_collected += parseFloat(f.admission_fee_paid || 0);
        term_allocated += parseFloat(f.term_fee || 0);
        term_collected += parseFloat(f.term_fee_paid || 0);
        daycare_allocated += parseFloat(f.daycare_fee || 0);
        daycare_collected += parseFloat(f.daycare_fee_paid || 0);
      });
      
      let total_overdue = 0;
      (overdueData || []).forEach(inst => {
        total_overdue += parseFloat(inst.amount || 0);
      });
      
      const admission_pct = admission_allocated > 0 ? (admission_collected / admission_allocated) * 100 : 0;
      const term_pct = term_allocated > 0 ? (term_collected / term_allocated) * 100 : 0;
      const daycare_pct = daycare_allocated > 0 ? (daycare_collected / daycare_allocated) * 100 : 0;
      
      const metrics = {
        total_students: totalStudents || 0,
        total_allocated,
        total_collected,
        total_pending,
        total_overdue,
        admission_allocated,
        admission_collected,
        admission_pct,
        term_allocated,
        term_collected,
        term_pct,
        daycare_allocated,
        daycare_collected,
        daycare_pct
      };
      
      // 2. Fetch specific list details
      if (type === "arrears") {
        const { data: installmentsData } = await supabase
          .from("installments")
          .select(`
            due_date,
            status,
            fees (
              pending_amount,
              students (
                student_name,
                parent_name
              )
            )
          `)
          .neq("status", "paid")
          .lt("due_date", todayStr);
          
        const arrearsMap = {};
        (installmentsData || []).forEach(inst => {
          const student = inst.fees?.students;
          if (!student) return;
          const studentName = student.student_name;
          const parentName = student.parent_name;
          const outstanding = parseFloat(inst.fees.pending_amount || 0);
          
          if (!arrearsMap[studentName]) {
            arrearsMap[studentName] = {
              student_name: studentName,
              parent_name: parentName,
              outstanding_amount: outstanding,
              oldest_due_date: inst.due_date
            };
          } else {
            if (inst.due_date < arrearsMap[studentName].oldest_due_date) {
              arrearsMap[studentName].oldest_due_date = inst.due_date;
            }
          }
        });
        
        const arrearsList = Object.values(arrearsMap).map(row => {
          const oldest = new Date(row.oldest_due_date);
          const today = new Date(todayStr);
          const diffTime = Math.abs(today - oldest);
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return {
            ...row,
            days_overdue: Math.max(0, diffDays)
          };
        });
        
        // Sort by days overdue
        arrearsList.sort((a, b) => b.days_overdue - a.days_overdue);
        metrics.arrears_list = arrearsList;
        
      } else if (type === "roster") {
        const { data: rosterData } = await supabase
          .from("students")
          .select(`
            student_name,
            admission_number,
            class,
            fees (
              total_fee,
              paid_amount
            )
          `)
          .order("class", { ascending: true })
          .order("student_name", { ascending: true });
          
        metrics.roster_list = (rosterData || []).map(row => ({
          admission_number: row.admission_number,
          student_name: row.student_name,
          class: row.class,
          total_fee: parseFloat(row.fees?.total_fee || 0),
          paid_amount: parseFloat(row.fees?.paid_amount || 0)
        }));
      }
      
      generateReportPDF(type, metrics, filename);
    }
  },

  // --- Notifications Services ---
  notifications: {
    getAll: async (page = 1, limit = 20) => {
      // Calculate pagination offset
      const from = (page - 1) * limit;
      const to = from + limit - 1;
      
      // Query notifications
      const { data, count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(from, to);
        
      if (error) throw error;
      
      return {
        data: data || [],
        count: count || 0
      };
    },

    getUnreadCount: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("is_read", false);
        
      if (error) throw error;
      return { count: count || 0 };
    },

    markAsRead: async (id) => {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", id)
        .select("*")
        .single();
        
      if (error) throw error;
      return data;
    },

    markAllAsRead: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("is_read", false)
        .select("*");
        
      if (error) throw error;
      return { success: true, count: data?.length || 0 };
    }
  }
};
