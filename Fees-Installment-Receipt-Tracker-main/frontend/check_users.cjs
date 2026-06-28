const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = "https://bnqweuoxwjyfifdlitcp.supabase.co";
const supabaseAnonKey = "sb_publishable_XSy96DBZGTfRrWYatgDS1A_0ItymfLO";

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function run() {
  console.log("Signing in as admin@school.com...");
  const { data, error } = await supabase.auth.signInWithPassword({
    email: "admin@school.com",
    password: "admin123"
  });
  
  if (error) {
    console.error("Auth failed:", error.message);
    return;
  }
  
  console.log("Auth success!");
  
  // Now query users table
  const { data: users, error: uErr } = await supabase
    .from("users")
    .select("*");
    
  if (uErr) {
    console.error("Query users failed:", uErr.message);
  } else {
    console.log("\nUsers in public.users table:");
    users.forEach(u => {
      console.log(`- ID: ${u.user_id}, Email: ${u.email}, Role: ${u.role}, UUID: ${u.firebase_uid}`);
    });
  }
  
  // Now query students table
  const { data: students, error: sErr } = await supabase
    .from("students")
    .select("student_id, student_name, parent_email, user_id");
    
  if (sErr) {
    console.error("Query students failed:", sErr.message);
  } else {
    console.log("\nStudents in public.students table:");
    students.forEach(s => {
      console.log(`- ID: ${s.student_id}, Name: ${s.student_name}, Parent Email: ${s.parent_email}, Linked User ID: ${s.user_id}`);
    });
  }
}

run();
