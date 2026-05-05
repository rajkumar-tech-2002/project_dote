import React, { useMemo } from 'react';
import { ArrowLeft, Printer } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import govtLogo from '../../assets/govt_logo.png';
import { formatDate, formatDateTime } from '../../utils/dateUtils';

export default function ReportPdfPreview({ title, backPath }) {
  const location = useLocation();
  const navigate = useNavigate();

  const reportData = location.state?.reportData;
  const hasReport = useMemo(() => Boolean(reportData?.rows?.length), [reportData]);
  const isDateWiseList = reportData?.reportType === 'date';
  const isDateCollectionList = reportData?.reportType === 'date_collection';
  const hasDynamicColumns = Array.isArray(reportData?.exportColumns) && reportData.exportColumns.length > 0;
  const isStudentRowPdf = isDateWiseList || isDateCollectionList || reportData?.reportType === 'unified';
  const formatInr = (n) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(n || 0));
  const currentYear = new Date().getFullYear();
  const academicYear = `${currentYear}-${currentYear + 1}`;

  const handleBack = () => {
    navigate(backPath);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="w-full bg-white text-black">
      <div className="print:hidden sticky top-16 z-40 bg-white border-b border-slate-200 px-6 py-4 mb-6 flex flex-wrap justify-between items-center gap-3 shadow-sm">
        <div>
          <h2 className="font-bold text-slate-800">Application Report Review</h2>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Official Format Verification</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 shadow-sm"
          >
            <ArrowLeft size={16} />
            Back
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={!hasReport}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 disabled:opacity-50"
          >
            <Printer size={16} />
            Print Report
          </button>
        </div>
      </div>

      <div className="max-w-[21cm] mx-auto print:max-w-full print:m-0">
        {hasReport ? (
          <div className="report-sheet p-[1.2cm] border-2 border-black mb-8 print:mb-0 print:p-[10mm] bg-white page-break flex flex-col">
            <div className="flex items-center justify-center gap-4 mb-8">
              <img src={govtLogo} alt="Government logo" className="w-14 h-14 object-contain" />
              <div className="text-center space-y-2">
                <p className="font-bold text-[12px]">DIRECTORATE OF TECHNICAL EDUCATION, CHENNAI - 600025.</p>
                <p className="font-bold text-[12px]">Academic Year :  {academicYear}</p>
                <p className="font-bold text-[13px]">{reportData.heading || 'APPLICATION REPORT'}</p>
                {reportData.dateFrom && reportData.dateTo && (
                  <p className="font-bold text-[11px] text-slate-700">
                    Report Period: {formatDate(reportData.dateFrom)} to {formatDate(reportData.dateTo)}
                  </p>
                )}
              </div>
            </div>

            <div className="flex-1">

            {/* <p className="text-[12px] font-bold mb-3">College Code: {reportData.collegeCode || '—'}</p> */}

            <table className="w-full border-collapse text-[11px] mb-6">
              <thead>
                <tr>
                  <th className="border border-black p-1 text-left w-16">Sl.No</th>
                  {hasDynamicColumns ? (
                    reportData.exportColumns.map((column) => (
                      <th key={column.key} className="border border-black p-1 text-left">
                        {column.label}
                      </th>
                    ))
                  ) : isStudentRowPdf ? (
                    <>
                      <th className="border border-black p-1 text-left">Student Name</th>
                      <th className="border border-black p-1 text-left">Application Number</th>
                      <th className="border border-black p-1 text-left">Gender</th>
                      <th className="border border-black p-1 text-left">District</th>
                      <th className="border border-black p-1 text-left">College</th>
                      <th className="border border-black p-1 text-left">Hostel</th>
                      <th className="border border-black p-1 text-left">Status</th>
                    </>
                  ) : (
                    <>
                      <th className="border border-black p-1 text-left">{reportData.tableTitle || 'Category'}</th>
                      <th className="border border-black p-1 text-left w-28">Count</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {hasDynamicColumns
                  ? (reportData.exportRows || reportData.rows).map((row, index) => (
                      <tr key={`export-${index}`}>
                        <td className="border border-black p-1">{index + 1}</td>
                        {reportData.exportColumns.map((column) => (
                          <td key={`${column.key}-${index}`} className="border border-black p-1">
                            {row[column.label] || row[column.key] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))
                  : isStudentRowPdf
                  ? reportData.rows.map((row, index) => (
                      <tr key={`${row.label}-${row.applicationNo}-${index}`}>
                        <td className="border border-black p-1">{index + 1}</td>
                        <td className="border border-black p-1">{row.studentName}</td>
                        <td className="border border-black p-1">{row.applicationNo}</td>
                        <td className="border border-black p-1">{row.gender || '—'}</td>
                        <td className="border border-black p-1">{row.district || '—'}</td>
                        <td className="border border-black p-1">{row.collegeSelected || '—'}</td>
                        <td className="border border-black p-1">{row.hostel || '—'}</td>
                        <td className="border border-black p-1">{row.status || '—'}</td>
                      </tr>
                    ))
                  : reportData.rows.map((row, index) => (
                      <tr key={`${row.label}-${index}`}>
                        <td className="border border-black p-1">{index + 1}</td>
                        <td className="border border-black p-1">{row.label}</td>
                        <td className="border border-black p-1">{row.count}</td>
                      </tr>
                    ))}
              </tbody>
            </table>

            <div className="report-footer mt-auto pt-4 border-t border-slate-200 flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              <span>Downloaded on: {formatDateTime(new Date())}</span>
              <span className="page-counter">Page </span>
            </div>
          </div>
        </div>
      ) : (
          <div className="h-[920px] flex items-center justify-center text-slate-500 text-sm font-medium">
            Report preview is unavailable. Please go back and generate the report again.
          </div>
        )}
      </div>

      <style
        dangerouslySetInnerHTML={{
          __html: `
            @page {
              size: A4 portrait;
              margin: 8mm;
            }
            @media print {
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                height: auto !important;
                background: white !important;
              }
              nav, aside, footer, .print\\:hidden {
                display: none !important;
              }
              main, .md\\:ml-64, .pt-16 {
                margin: 0 !important;
                padding: 0 !important;
                max-width: none !important;
              }
              .page-break {
                page-break-after: auto;
                box-shadow: none !important;
              }
              .report-sheet {
                width: 100% !important;
                min-height: 281mm !important;
                break-inside: auto;
                position: relative;
                padding-bottom: 20mm !important;
              }
              .report-footer {
                position: fixed;
                bottom: 10mm;
                left: 10mm;
                right: 10mm;
                display: flex !important;
                background: white;
              }
              .page-counter::after {
                content: counter(page);
              }
            }
            .report-sheet {
              min-height: 281mm;
              display: flex;
              flex-direction: column;
            }
            .report-footer {
              display: none;
            }
          `,
        }}
      />
    </div>
  );
}
