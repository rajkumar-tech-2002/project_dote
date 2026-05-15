import React from 'react';
import { FileText } from 'lucide-react';
import govtLogo from '../assets/govt_logo.png';
import { formatDate, formatDateTime } from '../utils/dateUtils';

const resolveDocUrl = (path) => {
  if (!path) return "";
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) return path;
  // Clean path: remove leading slashes and redundant 'uploads/' segments
  const cleanPath = path.replace(/^\/+/, '').replace(/^uploads\//, '');
  return `/uploads/${cleanPath}`;
};

const ApplicationReport = ({ data, colleges = [], headerActions = null }) => {
  const s = data?.student;
  const m = data?.marks;

  if (!s) return null;

  const handlePrint = () => {
    window.print();
  };

  // Parsing educational history from comma-separated strings
  const parseEduHistory = () => {
    if (!s.standard_studied) return [];
    const standards = s.standard_studied.split(',');
    const schools = (s.standard_school_name || '').split(',');
    const years = (s.standard_yop || '').split(',');
    const districts = (s.standard_district || '').split(',');
    const states = (s.standard_state || '').split(',');

    return standards.map((std, i) => ({
      standard: std,
      school: schools[i] || '',
      year: years[i] || '',
      district: districts[i] || '',
      state: states[i] || ''
    }));
  };

  const eduHistory = parseEduHistory();
  const printTimestamp = formatDateTime(new Date());

  // Determine active qualification type
  const getQualifyingType = () => {
    if (m?.iti === 'Yes' || m?.iti === 'yes') return 'iti';
    if (m?.hsc === 'Yes' || m?.hsc === 'yes') return 'hsc';
    if (m?.sslc === 'Yes' || m?.sslc === 'yes') return 'sslc';
    return 'hsc'; // Default fallback
  };

  const qType = getQualifyingType();
  const qPrefix = qType.toLowerCase();

  const getMarksData = () => {
    const subjects = [];
    for (let i = 1; i <= 10; i++) {
      if (m?.[`${qPrefix}_subject${i}`]) {
        subjects.push({
          name: m[`${qPrefix}_subject${i}`],
          obtained: m[`${qPrefix}_subject${i}_obtained_mark`],
          max: m[`${qPrefix}_subject${i}_max_mark`] || '100'
        });
      }
    }
    return subjects;
  };

  const marks = getMarksData();
  const parseCollegeChoices = (choices) => {
    if (!choices) return [];
    if (Array.isArray(choices)) return choices.filter(Boolean).map(String);
    if (typeof choices === 'string') {
      if (choices.startsWith('[')) {
        try {
          const parsed = JSON.parse(choices);
          return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [String(choices)];
        } catch (e) {
          return choices.split(',').map(c => c.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
        }
      }
      return choices.split(',').map(c => c.trim()).filter(Boolean);
    }
    return [];
  };

  const preferences = parseCollegeChoices(s.college_choices);

  return (
    <div className="w-full bg-slate-100 text-black font-serif selection:bg-blue-100 print:bg-white">
      {/* Action Bar - Hidden when printing */}
      <div className="print:hidden relative z-20 bg-white border-b-2 border-blue-100 px-4 sm:px-8 py-4 mb-6 flex flex-col md:flex-row gap-4 justify-between items-center shadow-lg no-serif">
        <div className="flex-1 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          <div className="shrink-0">
            <div className="flex items-center gap-2 mb-1 justify-center sm:justify-start">
              <h2 className="font-black text-slate-900 text-lg tracking-tight">Application Report Review</h2>
              <span className="px-2 py-0.5 bg-blue-600 text-white text-[9px] font-black rounded-full uppercase tracking-widest">Official</span>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Official Format Verification</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {headerActions}
          <button
            onClick={handlePrint}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase tracking-widest text-[11px] rounded-xl transition-all flex items-center gap-2 border-none cursor-pointer shadow-lg shadow-emerald-100 active:scale-95"
          >
            <FileText size={16} /> Print Official Report
          </button>
        </div>
      </div>

      {/* Report Container - Flowing Content */}
      <div className="
        report-container
        report-page
        w-full
        max-w-4xl
        mx-auto
        my-8
        bg-white
        shadow-2xl
        border
        border-slate-200
        print:border-0
        print:shadow-none
        rounded-sm
        p-4
        md:p-[10mm]
        print:p-0
        relative
      ">

        {/* FIRST PAGE HEADER - ONLY ONCE */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-b border-black pb-2 mb-2 gap-2">
          <img src={govtLogo} alt="Govt Logo" className="w-20 h-20 sm:w-24 sm:h-24 object-contain" />
          <div className="text-center flex-1">
            <h1 className="text-base sm:text-[20px] font-bold uppercase leading-tight">
              APPLICATION FORM FOR ADMISSION TO GOVERNMENT<br className="hidden sm:block" />
              POLYTECHNIC COLLEGE 2026
            </h1>
          </div>
          <div className="hidden sm:block w-24"></div> {/* Spacer for symmetry */}
        </div>

        <div className="text-center sm:text-right mb-6">
          <p className="font-bold text-sm tracking-tight">APPLICATION NO : {s.application_no || '--'}</p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-4 relative mb-10 info-block">
          {/* Details Table */}
          <div className="flex-1 space-y-2.5">
            <DataRow label="Candidate Name" value={s.student_name} />
            <DataRow label="Father's/Guardian's Name" value={s.father_name} />
            <DataRow label="Mother Name" value={s.mother_name} />
            <DataRow label="Mother Tongue" value={s.mother_tongue} />
            <DataRow label="Parent/Guardian Occupation" value={s.parent_occupation} />
            <DataRow label="Parent/Guardian Annual Income" value={s.parent_annual_income ? `LESS THAN ${s.parent_annual_income}` : ''} />
            <DataRow label="Date of Birth" value={formatDate(s.dob)} />
            <DataRow label="Age" value={s.age} />
            <DataRow label="Gender" value={s.gender} />
            <DataRow label="Citizenship" value={s.citizenship} />
            <DataRow label="Nativity" value={s.nativity} />
            <DataRow label="Civic Native" value={s.civic_native} />
            <DataRow label="Religion" value={s.religion} />
            <DataRow label="Community" value={s.community} />
            <DataRow label="Caste" value={s.caste} />
            <DataRow label="Communication Address" value={s.communication_address} />
            <DataRow label="Permanent Address" value={s.permanent_address || s.communication_address} />
            <DataRow label="Mobile No" value={s.mobile} />
            <DataRow label="Alternative Mobile No" value={s.alt_mobile} />
            <DataRow label="Email ID" value={s.email} />
            <DataRow label="Aadhar Number" value={s.aadhar} />
            <DataRow label="Are you Government School Student" value={s.school_type === 'govt' ? 'YES' : 'NO'} />
          </div>

          {/* Photo Box */}
          <div className="sm:absolute sm:right-0 sm:top-0 w-[3.5cm] h-[4.5cm] border border-black p-0.5 bg-white mx-auto sm:mx-0">
            <div className="w-full h-full border border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
              {s.photo ? (
                <img src={resolveDocUrl(s.photo)} alt="Photo" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[10px] text-slate-400 text-center uppercase p-4">Affix Your Recent Passport Size Photo Here</span>
              )}
            </div>
          </div>
        </div>

        {/* SPECIAL RESERVATION */}
        <div className="mt-8 overflow-x-auto table-section">
          <table className="w-full border-collapse border border-black text-[12px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="3" className="border border-black p-1.5 text-left uppercase font-bold bg-white">SPECIAL RESERVATION</th></tr>
              <tr className="bg-white italic font-normal">
                <td className="border border-black p-1.5 w-1/3">Differently Abled</td>
                <td className="border border-black p-1.5 w-1/3">Eminent Sports Person</td>
                <td className="border border-black p-1.5 w-1/3">Ex-Servicemen</td>
              </tr>
            </thead>
            <tbody>
              <tr className="font-bold">
                <td className="border border-black p-1.5 uppercase">{s.differently_abled || 'NO'}</td>
                <td className="border border-black p-1.5 uppercase">{s.eminent_sports || 'NO'}</td>
                <td className="border border-black p-1.5 uppercase">{s.ex_servicemen || 'NO'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* CIVIC INFORMATION */}
        <div className="mt-8 overflow-x-auto table-section">
          <table className="w-full border-collapse border border-black text-[12px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="3" className="border border-black p-1.5 text-left uppercase font-bold bg-white">CIVIC INFORMATION</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-1.5"><span className="italic">Mother Tongue</span><br /><span className="font-bold uppercase">{s.mother_tongue || '-'}</span></td>
                <td className="border border-black p-1.5"><span className="italic">Medium Of Instruction</span><br /><span className="font-bold uppercase">{s.medium_of_instruction || '-'}</span></td>
                <td className="border border-black p-1.5"><span className="italic">Parent Occupation</span><br /><span className="font-bold uppercase">{s.parent_occupation || '-'}</span></td>
              </tr>
              <tr>
                <td className="border border-black p-1.5"><span className="italic">Civic Native</span><br /><span className="font-bold uppercase">{s.civic_native || '-'}</span></td>
                <td className="border border-black p-1.5"><span className="italic">Civic School</span><br /><span className="font-bold uppercase">{s.civic_school_type || '-'}</span></td>
                <td className="border border-black p-1.5"><span className="italic">Nativity</span><br /><span className="font-bold uppercase">{s.nativity || '-'}</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* DETAILS OF INSTITUTE LAST STUDIED */}
        <div className="mt-8 overflow-x-auto table-section">
          <table className="w-full border-collapse border border-black text-[12px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="2" className="border border-black p-1.5 text-left uppercase font-bold bg-white">DETAILS OF INSTITUTE LAST STUDIED</th></tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-1.5 w-1/2"><span className="italic">Name of the Institute</span><br /><span className="font-bold uppercase">{s.last_institution_name || '-'}</span></td>
                <td className="border border-black p-1.5 w-1/2"><span className="italic">District</span><br /><span className="font-bold uppercase">{s.last_institution_district || '-'}</span></td>
              </tr>
              <tr>
                <td className="border border-black p-1.5 w-1/2"><span className="italic">Register No.</span><br /><span className="font-bold uppercase">{s.last_institution_register_no || '-'}</span></td>
                <td className="border border-black p-1.5 w-1/2"><span className="italic">EMIS No.</span><br /><span className="font-bold uppercase">{s.last_institution_emis_no || '-'}</span></td>
              </tr>
              <tr>
                <td colSpan="2" className="border border-black p-1.5"><span className="italic">Board</span><br /><span className="font-bold uppercase">{s.last_institution_board || '-'}</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* STUDY DETAILS */}
        <div className="mt-8 overflow-x-auto table-section">
          <table className="w-full border-collapse border border-black text-[12px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="5" className="border border-black p-1.5 text-left uppercase font-bold bg-white">STUDY DETAILS</th></tr>
              <tr className="font-bold bg-white">
                <td className="border border-black p-1.5 w-24">STANDARD</td>
                <td className="border border-black p-1.5">SCHOOL NAME</td>
                <td className="border border-black p-1.5 w-28">YEAR OF PASSING</td>
                <td className="border border-black p-1.5 w-32">DISTRICT</td>
                <td className="border border-black p-1.5 w-24">STATE</td>
              </tr>
            </thead>
            <tbody>
              {eduHistory.map((edu, idx) => (
                <tr key={idx}>
                  <td className="border border-black p-1.5">{edu.standard}</td>
                  <td className="border border-black p-1.5 uppercase">{edu.school}</td>
                  <td className="border border-black p-1.5">{edu.year}</td>
                  <td className="border border-black p-1.5 uppercase">{edu.district}</td>
                  <td className="border border-black p-1.5 uppercase">{edu.state}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* MARKS OBTAINED */}
        <div className="mt-8 overflow-x-auto table-section">
          <table className="w-full border-collapse border border-black text-[12px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="3" className="border border-black p-1.5 text-left uppercase font-bold bg-white">MARKS OBTAINED IN QUALIFYING EXAMINATION</th></tr>
              <tr className="font-bold text-center bg-white">
                <td className="border border-black p-1.5 text-left">SUBJECT</td>
                <td className="border border-black p-1.5 w-40">MARKS OBTAINED</td>
                <td className="border border-black p-1.5 w-40">MAXIMUM MARKS</td>
              </tr>
            </thead>
            <tbody>
              {marks.map((mark, idx) => (
                <tr key={idx}>
                  <td className="border border-black p-1.5 uppercase">{mark.name}</td>
                  <td className="border border-black p-1.5 text-center font-bold">{mark.obtained}</td>
                  <td className="border border-black p-1.5 text-center">{mark.max}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="border border-black p-1.5 uppercase">Grand Total</td>
                <td className="border border-black p-1.5 text-center">{m?.[`${qPrefix}_total_obtained_mark`] || '0'}</td>
                <td className="border border-black p-1.5 text-center">{m?.[`${qPrefix}_total_mark`] || '0'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* COLLEGE DETAILS */}
        <div className="mt-8 overflow-x-auto table-section">
          <table className="w-full border-collapse border border-black text-[12px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="2" className="border border-black p-1.5 text-left uppercase font-bold bg-white">COLLEGE DETAILS</th></tr>
              <tr className="font-bold uppercase text-[11px] bg-white">
                <td className="border border-black p-1.5 w-20">CHOICES</td>
                <td className="border border-black p-1.5">COLLEGE SELECTED</td>
              </tr>
            </thead>
            <tbody>
              {preferences.length > 0 ? preferences.map((code, idx) => {
                const col = colleges.find(c => String(c.ins_code) === String(code));
                return (
                  <tr key={idx}>
                    <td className="border border-black p-1.5 text-center">{idx + 1}</td>
                    <td className="border border-black p-1.5 uppercase">{code} - {col?.ins_name || 'N/A'}{col?.ins_city ? `, ${col.ins_city}` : ''}</td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan="2" className="border border-black p-1.5 text-center italic py-4">No choices selected</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ADDITIONAL INFO */}
        <div className="mt-8 space-y-4 text-[13px] sm:text-[14px] table-section">
          <div className="flex gap-4">
            <span className="w-64">Hostel Facility Needed</span>
            <span className="font-bold shrink-0">:</span>
            <span className="font-bold uppercase">{s.hostel_choice || 'no'}</span>
          </div>
          <div className="flex gap-4">
            <span className="w-64">Women's Only</span>
            <span className="font-bold shrink-0">:</span>
            <span className="font-bold uppercase">{s.womens_choice || 'no'}</span>
          </div>
        </div>

        {/* UPLOADED DOCUMENTS SUMMARY - Text Only */}
        <div className="mt-12 table-section print-section">
          <table className="w-full border-collapse border border-black text-[13px]">
            <thead>
              <tr>
                <th colSpan="2" className="border border-black p-3 text-left uppercase font-bold bg-white text-[14px]">
                  UPLOADED DOCUMENTS SUMMARY
                </th>
              </tr>
            </thead>
            <tbody className="font-bold">
              {[
                { label: 'PHOTO', path: s.photo },
                { label: 'MARKSHEET CERTIFICATE', path: s.marksheet_certificate },
                { label: 'TRANSFER CERTIFICATE', path: s.transfer_certificate },
                { label: 'COMMUNITY CERTIFICATE', path: s.community_certificate },
                { label: 'EXPERIENCE CERTIFICATE', path: s.experience_certificate || s.experinece_certificate }
              ].map((doc, idx) => {
                const isUploaded = doc.path && doc.path.length > 5;
                return (
                  <tr key={idx}>
                    <td className="border border-black p-3 w-1/2 uppercase font-normal text-slate-700">{doc.label}</td>
                    <td className={`border border-black p-3 uppercase ${isUploaded ? 'text-emerald-700' : 'text-red-600'}`}>
                      {isUploaded ? 'UPLOADED' : 'NOT UPLOADED'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* PAYMENT RECEIPT - Keep together */}
        <div className="mt-12 overflow-x-auto table-section print-section">
          <table className="w-full border-collapse border border-black text-[13px] min-w-[600px] sm:min-w-0">
            <thead>
              <tr><th colSpan="2" className="border border-black p-3 text-left uppercase font-bold bg-white text-[14px]">PAYMENT RECEIPT</th></tr>
            </thead>
            <tbody className="font-bold">
              <tr>
                <td className="border border-black p-3 w-1/2 uppercase font-normal text-slate-700">APPLICATION NO</td>
                <td className="border border-black p-3 uppercase">{s.application_no || '--'}</td>
              </tr>
              <tr>
                <td className="border border-black p-3 uppercase font-normal text-slate-700">CANDIDATE NAME</td>
                <td className="border border-black p-3 uppercase font-bold">{s.student_name}</td>
              </tr>
              <tr>
                <td className="border border-black p-3 uppercase font-normal text-slate-700">PAYMENT REQ.ID</td>
                <td className="border border-black p-3 uppercase font-bold">{s.payment_order_id || '--'}</td>
              </tr>
              <tr>
                <td className="border border-black p-3 uppercase font-normal text-slate-700">TRANSACTION ID</td>
                <td className="border border-black p-3 uppercase font-bold">{s.payment_id || '--'}</td>
              </tr>
              <tr>
                <td className="border border-black p-3 uppercase font-normal text-slate-700">TRANSACTION TIME</td>
                <td className="border border-black p-3 uppercase font-bold">{formatDateTime(s.payment_date)}</td>
              </tr>
              <tr>
                <td className="border border-black p-3 uppercase font-normal text-slate-700">TRANSACTION AMOUNT</td>
                <td className="border border-black p-3 uppercase font-bold text-lg">
                  {s.payment_amount ? `₹ ${parseFloat(s.payment_amount).toFixed(2)}` : '₹ 0.00'}
                </td>
              </tr>
            </tbody>
          </table>
          <div className="mt-8 text-[11px] leading-relaxed text-slate-600 italic">
            The validity of this receipt is subject to realization of the amount in the POLYTECHNIC CENTRE Account. This is a computer
            generated receipt and requires no signature. All kinds of refunds will be processed only by The Office of Secretary,
            POLYTECHNIC CENTRE, after notification in the POLYTECHNIC CENTRE portal.
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        @page {
          size: A4;
          margin-top: 4mm;
          margin-right: 6mm;
          margin-bottom: 6mm;
          margin-left: 6mm;
        }

        html,
        body {
          margin: 0;
          padding: 0;
          background: #f1f5f9;
          font-family: "Times New Roman", serif;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .report-page {
          min-height: 297mm;
        }

        * {
          box-sizing: border-box;
        }

        .font-serif {
          font-family: "Times New Roman", Times, serif;
        }

        .no-serif {
          font-family: ui-sans-serif, system-ui, sans-serif;
        }

        table {
          width: 100%;
          border-collapse: collapse;
        }

        table th,
        table td {
          border-color: black !important;
        }

        @media print {

          html,
          body {
            width: 210mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          nav,
          aside,
          footer,
          button,
          .print\\:hidden,
          .no-print,
          .sidebar,
          .header,
          .topbar {
            display: none !important;
          }

          .report-container {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
          }

          .report-page {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 2mm !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            overflow: visible !important;
          }

          .overflow-x-auto {
            overflow: visible !important;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            page-break-inside: auto;
            font-size: 10px;
          }

          tr,
          td,
          th {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            vertical-align: top;
          }

          thead {
            display: table-header-group;
          }

          tfoot {
            display: table-footer-group;
          }

          .table-section,
          .info-block,
          .print-section {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          h1,
          h2,
          h3,
          h4,
          p {
            page-break-after: avoid;
          }

          img {
            max-width: 100%;
          }

          * {
            overflow: visible !important;
            box-sizing: border-box;
          }
        }
      ` }} />
    </div>
  );
};

const DataRow = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row gap-1 sm:gap-4 text-[12px] sm:text-[12.5px] leading-snug items-start">
    <span className="w-full sm:w-60 uppercase font-normal shrink-0 text-slate-700">{label}</span>
    <span className="hidden sm:block font-bold shrink-0 w-2 text-center">:</span>
    <span className="font-bold uppercase flex-1 whitespace-pre-wrap">{value || '--'}</span>
  </div>
);

export default ApplicationReport;
