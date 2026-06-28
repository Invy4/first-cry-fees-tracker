import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export const generateReceiptPDF = (receipt, parentName, remainingBalance, feeCategory, admissionNumber, installmentNumber) => {
  const doc = new jsPDF();
  
  // Set fonts, titles
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(75, 46, 33); // #4B2E21 - Brand primary brown
  doc.text("FIRSTCRY INTELLITOTS PORTAL", 105, 20, { align: "center" });
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(120, 113, 108); // #78716C - Neutral mute
  doc.text("Official Payment Receipt & Fee Settlement Ledger", 105, 26, { align: "center" });
  
  // Gold line
  doc.setDrawColor(242, 230, 179); // #F2E6B3 - Brand secondary gold
  doc.setLineWidth(1);
  doc.line(15, 30, 195, 30);
  
  // Receipt Details Table
  autoTable(doc, {
    startY: 35,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 2, font: "helvetica" },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 35 },
      1: { cellWidth: 55 },
      2: { fontStyle: "bold", cellWidth: 30 },
      3: { cellWidth: 60 }
    },
    body: [
      ["Receipt Number:", receipt.receipt_number, "Payment Date:", receipt.payment_date],
      ["Payment Method:", String(receipt.payment_method).toUpperCase().replace("_", " "), "Status:", "COMPLETED & RECORDED"]
    ]
  });
  
  // Student & Parent Information
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(75, 46, 33);
  doc.text("Student & Parent Information", 15, doc.lastAutoTable.finalY + 10);
  
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 13,
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 4, fillColor: [255, 253, 247], lineColor: [231, 229, 228], font: "helvetica" }, // Cream background
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 35 },
      1: { cellWidth: 55 },
      2: { fontStyle: "bold", cellWidth: 35 },
      3: { cellWidth: 55 }
    },
    body: [
      ["Student Name:", receipt.student_name, "Admission Number:", admissionNumber || "N/A"],
      ["Parent Name:", parentName || "N/A", "Installment Term:", installmentNumber ? `Installment #${installmentNumber}` : "N/A"],
      ["Fee Category:", feeCategory || "General Fee Account", "", ""]
    ]
  });
  
  // Transaction Breakdown
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(75, 46, 33);
  doc.text("Transaction Breakdown", 15, doc.lastAutoTable.finalY + 10);
  
  const ledgerBody = [];
  if (feeCategory) {
    const categories = feeCategory.split(" & ");
    const share = parseFloat(receipt.amount_paid) / categories.length;
    categories.forEach(cat => {
      ledgerBody.push([`Installment Payment - ${cat}`, cat, `INR ${share.toFixed(2)}`]);
    });
  } else {
    ledgerBody.push(["Installment Payment", "General Fee", `INR ${parseFloat(receipt.amount_paid).toFixed(2)}`]);
  }
  
  ledgerBody.push(["", "Total Amount Settled:", `INR ${parseFloat(receipt.amount_paid).toFixed(2)}`]);
  ledgerBody.push(["", "Remaining Student Balance:", `INR ${parseFloat(remainingBalance).toFixed(2)}`]);
  
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 13,
    theme: "striped",
    head: [["Description", "Allocated Category", "Amount Paid"]],
    headStyles: { fillColor: [245, 245, 244], textColor: [28, 25, 22], fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 4, lineColor: [231, 229, 228], font: "helvetica" },
    columnStyles: {
      0: { cellWidth: 90 },
      1: { cellWidth: 50 },
      2: { halign: "right", cellWidth: 40 }
    },
    body: ledgerBody,
    didParseCell: function (data) {
      if (data.row.index >= ledgerBody.length - 2) {
        data.cell.styles.fontStyle = "bold";
      }
    }
  });
  
  // Signature / Footer
  const finalY = doc.lastAutoTable.finalY;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(28, 25, 22);
  doc.text("Verified by: FirstCry Intellitots Finance Office", 105, finalY + 15, { align: "center" });
  
  doc.setFontSize(8);
  doc.setTextColor(120, 113, 108);
  doc.text("Thank you for your prompt payment. This is a computer-generated receipt and requires no physical signature.", 105, finalY + 22, { align: "center" });
  
  doc.save(`Receipt_${receipt.receipt_number}.pdf`);
};

export const generateReportPDF = (reportType, metrics, filename) => {
  const doc = new jsPDF();
  
  let titleText = "FEE SYSTEM AUDIT & METRICS REPORT";
  if (reportType === "arrears") {
    titleText = "ARREARS & OVERDUE OUTSTANDING REPORT";
  } else if (reportType === "roster") {
    titleText = "STUDENT ENROLLMENT ROSTER DETAILS";
  }
  
  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(75, 46, 33);
  doc.text("FIRSTCRY INTELLITOTS", 105, 20, { align: "center" });
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(120, 113, 108);
  doc.text(titleText, 105, 26, { align: "center" });
  
  // Gold line
  doc.setDrawColor(242, 230, 179);
  doc.setLineWidth(1);
  doc.line(15, 30, 195, 30);
  
  // Date
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(28, 25, 22);
  const todayStr = new Date().toISOString().split("T")[0];
  doc.text(`Generated Date: ${todayStr} | Currency: INR (₹)`, 15, 36);
  
  // Metrics Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(75, 46, 33);
  doc.text("System Metrics Summary", 15, 45);
  
  autoTable(doc, {
    startY: 48,
    theme: "striped",
    head: [["Metric Description", "Value / Aggregate Count"]],
    headStyles: { fillColor: [245, 245, 244], textColor: [28, 25, 22], fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 3, lineColor: [231, 229, 228], font: "helvetica" },
    columnStyles: {
      0: { cellWidth: 100 },
      1: { cellWidth: 80 }
    },
    body: [
      ["Total Students Registered:", String(metrics.total_students || 0)],
      ["Total Fees Allocated (Billed):", `INR ${(metrics.total_allocated || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
      ["Total Fees Collected (Paid):", `INR ${(metrics.total_collected || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
      ["Total Pending Balance (Expected):", `INR ${(metrics.total_pending || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
      ["Total Overdue Outstanding:", `INR ${(metrics.total_overdue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]
    ]
  });
  
  const finalY = doc.lastAutoTable.finalY;
  
  if (reportType === "collections") {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(75, 46, 33);
    doc.text("Fee Category Collections Progress", 15, finalY + 10);
    
    autoTable(doc, {
      startY: finalY + 13,
      theme: "striped",
      head: [["Fee Category", "Allocated (Billed)", "Collected (Paid)", "Progress (%)"]],
      headStyles: { fillColor: [245, 245, 244], textColor: [28, 25, 22], fontStyle: "bold" },
      styles: { fontSize: 9, cellPadding: 3, lineColor: [231, 229, 228], font: "helvetica" },
      body: [
        [
          "Admission Fee",
          `INR ${(metrics.admission_allocated || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `INR ${(metrics.admission_collected || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `${(metrics.admission_pct || 0).toFixed(1)}%`
        ],
        [
          "Term Fee",
          `INR ${(metrics.term_allocated || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `INR ${(metrics.term_collected || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `${(metrics.term_pct || 0).toFixed(1)}%`
        ],
        [
          "Daycare Fee",
          `INR ${(metrics.daycare_allocated || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `INR ${(metrics.daycare_collected || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          `${(metrics.daycare_pct || 0).toFixed(1)}%`
        ]
      ]
    });
  } else if (reportType === "arrears") {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(75, 46, 33);
    doc.text("Overdue Accounts Details", 15, finalY + 10);
    
    const arrearsList = metrics.arrears_list || [];
    if (arrearsList.length > 0) {
      const arrearsBody = arrearsList.map(row => [
        row.student_name,
        row.parent_name,
        `INR ${(row.outstanding_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
        `${row.days_overdue || 0} days`
      ]);
      
      autoTable(doc, {
        startY: finalY + 13,
        theme: "striped",
        head: [["Student Name", "Parent Name", "Outstanding", "Days Overdue"]],
        headStyles: { fillColor: [245, 245, 244], textColor: [28, 25, 22], fontStyle: "bold" },
        styles: { fontSize: 9, cellPadding: 3, lineColor: [231, 229, 228], font: "helvetica" },
        body: arrearsBody
      });
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(28, 25, 22);
      doc.text("No accounts are currently overdue or in arrears.", 15, finalY + 15);
    }
  } else if (reportType === "roster") {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(75, 46, 33);
    doc.text("Student Registration Roster", 15, finalY + 10);
    
    const rosterList = metrics.roster_list || [];
    if (rosterList.length > 0) {
      const rosterBody = rosterList.map(row => [
        row.admission_number,
        row.student_name,
        row.class,
        `INR ${(row.total_fee || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
        `INR ${(row.paid_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
      ]);
      
      autoTable(doc, {
        startY: finalY + 13,
        theme: "striped",
        head: [["Admission No", "Student Name", "Class", "Total Billed", "Total Paid"]],
        headStyles: { fillColor: [245, 245, 244], textColor: [28, 25, 22], fontStyle: "bold" },
        styles: { fontSize: 9, cellPadding: 3, lineColor: [231, 229, 228], font: "helvetica" },
        body: rosterBody
      });
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(28, 25, 22);
      doc.text("No students registered on the active roster.", 15, finalY + 15);
    }
  }
  
  // Footer
  const lastY = doc.lastAutoTable ? doc.lastAutoTable.finalY : finalY + 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(120, 113, 108);
  doc.text("End of Report. This document is compiled directly from the school's live database.", 105, lastY + 15, { align: "center" });
  
  doc.save(filename);
};
