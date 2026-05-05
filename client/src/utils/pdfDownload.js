import axios from 'axios';

/**
 * Download Professional Application PDF from Backend
 */
export const downloadOfficialPDF = async (applicationNo) => {
  try {
    const response = await axios.get('/api/student/download-pdf', {
      responseType: 'blob',
      withCredentials: true
    });
    
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Application_${applicationNo || 'DOTE'}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.parentNode.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (err) {
    console.error('Download Error:', err);
    alert('Error downloading PDF. Please try again.');
  }
};
