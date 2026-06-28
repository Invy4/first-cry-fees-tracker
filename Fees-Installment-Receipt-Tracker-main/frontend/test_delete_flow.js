import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://bnqweuoxwjyfifdlitcp.supabase.co';
const supabaseAnonKey = 'sb_publishable_XSy96DBZGTfRrWYatgDS1A_0ItymfLO';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testCascadeDeleteFlow() {
  try {
    console.log("1. Creating dummy student...");
    const uniqueNumber = `TEST-${Math.floor(Date.now() / 1000) % 10000}`;
    const { data: student, error: createErr } = await supabase.rpc('create_student', {
      p_student_name: 'Temp Cascade Test Student',
      p_parent_name: 'Test Parent',
      p_parent_email: 'testparent@example.com',
      p_parent_phone: '1234567890',
      p_class: 'Grade 1',
      p_admission_number: uniqueNumber,
      p_admission_date: new Date().toISOString().split('T')[0],
      p_admission_fee: 1000,
      p_term_fee: 2000,
      p_daycare_fee: 0,
      p_initial_payment: 500,
      p_due_date: new Date().toISOString().split('T')[0],
      p_installments_count: 3
    });

    if (createErr) {
      console.error("Error creating student:", createErr);
      return;
    }

    const studentId = student.student_id;
    console.log(`Created student with ID: ${studentId}`);

    // Fetch fee ID to verify it was created
    const { data: fee } = await supabase
      .from('fees')
      .select('fee_id')
      .eq('student_id', studentId)
      .single();

    const feeId = fee.fee_id;
    console.log(`Fee ID: ${feeId}`);

    console.log("2. Attempting to delete receipts...");
    const { error: rDelErr } = await supabase
      .from('receipts')
      .delete()
      .eq('student_id', studentId);

    if (rDelErr) {
      console.error("Error deleting receipts:", rDelErr);
      return;
    }
    console.log("Successfully deleted receipts.");

    console.log("3. Attempting to delete student directly...");
    const { error: sDelErr } = await supabase
      .from('students')
      .delete()
      .eq('student_id', studentId);

    if (sDelErr) {
      console.error("Error deleting student:", sDelErr);
      return;
    }
    console.log("Successfully deleted student.");

    // Now, verify if fee and installments were cascade deleted
    const { data: checkFee } = await supabase
      .from('fees')
      .select('*')
      .eq('fee_id', feeId)
      .maybeSingle();

    console.log("Checked fee after student deletion (should be null):", checkFee);

    const { data: checkInstallments } = await supabase
      .from('installments')
      .select('*')
      .eq('fee_id', feeId);

    console.log("Checked installments after student deletion (should be empty array):", checkInstallments);

  } catch (err) {
    console.error("Test failed:", err);
  }
}

testCascadeDeleteFlow();
