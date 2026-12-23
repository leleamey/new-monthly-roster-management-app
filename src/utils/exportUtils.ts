import { format, parseISO } from 'date-fns';
import { RosterEntry, User, Shift } from '../store/useStore';

// Excel Export using xlsx
export async function exportToExcel(
  roster: RosterEntry[],
  users: User[],
  shifts: Shift[],
  month: Date
) {
  const XLSX = await import('xlsx');
  const monthStr = format(month, 'yyyy-MM');
  const monthEntries = roster.filter(r => r.date.startsWith(monthStr));

  const data = [
    ['Date', 'Shift', 'Shift Time', 'Team Members'],
    ...shifts.flatMap(shift => {
      const shiftEntries = monthEntries.filter(r => r.shiftId === shift.id);
      const dates = [...new Set(shiftEntries.map(r => r.date))].sort();
      return dates.map(date => {
        const dayEntries = shiftEntries.filter(r => r.date === date);
        const members = dayEntries
          .map(r => users.find(u => u.id === r.userId)?.name || 'Unknown')
          .join(', ');
        return [
          format(parseISO(date), 'dd MMM yyyy (EEE)'),
          shift.name,
          `${shift.startTime} - ${shift.endTime}`,
          members,
        ];
      });
    }),
  ];

  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 20 }, { wch: 10 }, { wch: 20 }, { wch: 50 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Roster ${format(month, 'MMM yyyy')}`);
  XLSX.writeFile(wb, `TeamRoster_${format(month, 'MMMM_yyyy')}.xlsx`);
}

// PDF Export using jsPDF
export async function exportToPDF(
  roster: RosterEntry[],
  users: User[],
  shifts: Shift[],
  month: Date
) {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF({ orientation: 'landscape' });
  const monthStr = format(month, 'yyyy-MM');
  const monthEntries = roster.filter(r => r.date.startsWith(monthStr));

  // Title
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(`Team Roster – ${format(month, 'MMMM yyyy')}`, 14, 20);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated on: ${format(new Date(), 'dd MMM yyyy, HH:mm')}`, 14, 28);

  // Group by date
  const dates = [...new Set(monthEntries.map(r => r.date))].sort();

  const tableData = dates.flatMap(date => {
    return shifts.map(shift => {
      const members = monthEntries
        .filter(r => r.date === date && r.shiftId === shift.id)
        .map(r => users.find(u => u.id === r.userId)?.name || 'Unknown');
      return [
        format(parseISO(date), 'dd MMM yyyy'),
        format(parseISO(date), 'EEEE'),
        shift.name,
        `${shift.startTime} - ${shift.endTime}`,
        members.join(', ') || '—',
        members.length.toString(),
      ];
    });
  });

  autoTable(doc, {
    head: [['Date', 'Day', 'Shift', 'Time', 'Team Members', 'Count']],
    body: tableData,
    startY: 35,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [240, 245, 255] },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 25 },
      2: { cellWidth: 15 },
      3: { cellWidth: 30 },
      4: { cellWidth: 130 },
      5: { cellWidth: 15 },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const count = parseInt(data.cell.text[0]);
        if (count <= 2 && count > 0) {
          doc.setFillColor(254, 226, 226);
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
          doc.setTextColor(185, 28, 28);
          doc.text(data.cell.text[0], data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2, { align: 'center', baseline: 'middle' });
          doc.setTextColor(0);
        }
      }
    },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`Page ${i} of ${pageCount} | TeamRoster Pro`, 14, doc.internal.pageSize.height - 10);
  }

  doc.save(`TeamRoster_${format(month, 'MMMM_yyyy')}.pdf`);
  return doc.output('datauristring');
}

export function getWhatsAppLink(phone: string, message: string): string {
  const cleanPhone = phone.replace(/\D/g, '');
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
}

export function getEmailLink(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function generateRosterMessage(
  roster: RosterEntry[],
  users: User[],
  shifts: Shift[],
  month: Date
): string {
  const monthStr = format(month, 'yyyy-MM');
  const monthEntries = roster.filter(r => r.date.startsWith(monthStr));
  const dates = [...new Set(monthEntries.map(r => r.date))].sort().slice(0, 7); // First week only for WhatsApp

  let message = `📅 *Team Roster – ${format(month, 'MMMM yyyy')}*\n\n`;

  dates.forEach(date => {
    message += `*${format(parseISO(date), 'EEE, dd MMM')}*\n`;
    shifts.forEach(shift => {
      const members = monthEntries
        .filter(r => r.date === date && r.shiftId === shift.id)
        .map(r => users.find(u => u.id === r.userId)?.name || 'Unknown');
      if (members.length > 0) {
        message += `  ${shift.name}: ${members.join(', ')}\n`;
      }
    });
    message += '\n';
  });

  message += `\n_Generated by TeamRoster Pro_`;
  return message;
}
