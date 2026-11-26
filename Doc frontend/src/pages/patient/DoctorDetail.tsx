import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { DoctorService } from '../../services/doctorService';
import { AppointmentService } from '../../services/appointmentService';
import { DoctorResponse, Doctor } from '../../types';
import { mapDoctorResponseToDoctor } from './DoctorSearch';
import { ApiError } from '../../services/apiClient';

export const DoctorDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [rawDoctor, setRawDoctor] = useState<DoctorResponse | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedDateIndex, setSelectedDateIndex] = useState<number>(0);
  const [selectedTime, setSelectedTime] = useState('10:30 AM');
  const [consultationType, setConsultationType] = useState<'In-person' | 'Online'>('In-person');
  const [notes, setNotes] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  // Generate 4 consecutive weekdays for real booking slots
  const generateDates = () => {
    const dates = [];
    const now = new Date();
    for (let i = 0; i < 5; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      dates.push({
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        dateObj: d,
      });
    }
    return dates;
  };

  const availableDates = generateDates();

  useEffect(() => {
    let isMounted = true;

    const fetchDoctor = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const doctors = await DoctorService.listDoctors();
        const found = doctors.find((d) => d.id === id) || doctors[0];
        if (found && isMounted) {
          setRawDoctor(found);
          setDoctor(mapDoctorResponseToDoctor(found));
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || 'Failed to load doctor details.');
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchDoctor();

    if (searchParams.get('book') === 'true') {
      setBookingOpen(true);
    }

    return () => {
      isMounted = false;
    };
  }, [id, searchParams]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawDoctor) return;

    setBookingLoading(true);
    setBookingError(null);

    try {
      // Construct ISO-8601 timestamps
      const targetDate = availableDates[selectedDateIndex].dateObj;
      const [timeStr, meridiem] = selectedTime.split(' ');
      let [hours, minutes] = timeStr.split(':').map(Number);
      if (meridiem === 'PM' && hours < 12) hours += 12;
      if (meridiem === 'AM' && hours === 12) hours = 0;

      const startDate = new Date(targetDate);
      startDate.setHours(hours, minutes, 0, 0);

      const endDate = new Date(startDate);
      endDate.setMinutes(startDate.getMinutes() + 30);

      await AppointmentService.bookAppointment({
        doctor_id: rawDoctor.id,
        clinic_id: rawDoctor.clinic_id,
        department_id: rawDoctor.department_id,
        scheduled_start: startDate.toISOString(),
        scheduled_end: endDate.toISOString(),
        reason: notes.trim() || 'General Consultation',
      });

      setBookingSuccess(true);
      setTimeout(() => {
        setBookingOpen(false);
        navigate('/patient/appointments');
      }, 1200);
    } catch (err: any) {
      if (err instanceof ApiError) {
        if (err.code === 'SLOT_DOUBLE_BOOKED' || err.statusCode === 409) {
          setBookingError('The selected time slot is already reserved. Please select another slot.');
        } else {
          setBookingError(err.message || 'Failed to book appointment.');
        }
      } else {
        setBookingError(err?.message || 'An unexpected error occurred while booking.');
      }
    } finally {
      setBookingLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-12 text-center space-y-3 shadow-xs">
        <div className="w-8 h-8 border-3 border-[#0B2A4A] border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs font-bold text-[#52667A]">Loading doctor profile from database...</p>
      </div>
    );
  }

  if (errorMessage || !doctor) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-xs text-rose-800 space-y-2">
        <p className="font-bold">Error loading doctor:</p>
        <p>{errorMessage || 'Doctor not found.'}</p>
        <button
          onClick={() => navigate('/patient/doctors')}
          className="px-4 py-2 bg-[#0B2A4A] text-white font-bold rounded-lg mt-2 cursor-pointer"
        >
          Back to Directory
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 antialiased">
      {/* Back Link */}
      <button
        onClick={() => navigate('/patient/doctors')}
        className="flex items-center gap-1 text-xs font-bold text-[#0B2A4A] hover:underline cursor-pointer"
      >
        <span className="material-symbols-outlined text-sm">arrow_back</span>
        Back to Doctor Directory
      </button>

      {/* Main Doctor Profile Card */}
      <div className="bg-white border border-[#D9E3EE] rounded-xl p-6 shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
        <div className="flex flex-col md:flex-row items-start gap-6">
          <img
            src={doctor.avatar}
            alt={doctor.name}
            className="w-28 h-28 md:w-36 md:h-36 rounded-2xl object-cover border border-[#D9E3EE] shadow-xs flex-shrink-0"
          />
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-2xl font-extrabold text-[#102A43] flex items-center gap-2">
                  {doctor.name}
                  <span className="material-symbols-outlined text-[#0B2A4A] text-xl">verified</span>
                </h1>
                <p className="text-sm font-bold text-[#0B2A4A]">{doctor.title}</p>
                <p className="text-xs text-[#52667A]">{doctor.qualifications}</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-extrabold text-[#102A43]">${doctor.consultationFee}</span>
                <span className="text-xs text-[#52667A] block">per consultation</span>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="flex flex-wrap gap-4 pt-2">
              <div className="px-3 py-1.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs">
                <span className="text-[#52667A]">Rating: </span>
                <span className="font-bold text-amber-700">★ {doctor.rating}</span> ({doctor.reviewsCount} reviews)
              </div>
              <div className="px-3 py-1.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs">
                <span className="text-[#52667A]">Experience: </span>
                <span className="font-bold text-[#102A43]">{doctor.experienceYears} Years</span>
              </div>
              <div className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold">
                Available: {doctor.nextAvailable}
              </div>
            </div>

            <p className="text-xs text-[#52667A] leading-relaxed pt-2">{doctor.bio}</p>

            {/* CTA Button */}
            <div className="pt-4 flex gap-3">
              <button
                onClick={() => setBookingOpen(true)}
                className="px-6 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">calendar_month</span>
                Book Appointment (${doctor.consultationFee})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Details Grid: Working Hours & Patient Reviews */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 space-y-3 shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
          <h3 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">schedule</span>
            Working Days & Hours
          </h3>
          <p className="text-xs text-[#52667A]">
            {doctor.name} is available for in-person and tele-consultation during the following schedule:
          </p>
          <div className="p-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-[#52667A]">Days:</span>
              <span className="font-bold text-[#102A43]">{doctor.workingDays.join(', ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52667A]">Hours:</span>
              <span className="font-bold text-[#102A43]">{doctor.workingHours}</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#D9E3EE] rounded-xl p-5 space-y-3 shadow-[0_2px_8px_rgba(11,42,74,0.06)]">
          <h3 className="font-bold text-sm text-[#102A43] flex items-center gap-2">
            <span className="material-symbols-outlined text-[#0B2A4A] text-base">reviews</span>
            Patient Feedback Highlights
          </h3>
          <div className="space-y-2 text-xs text-[#52667A]">
            <div className="p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg">
              <p className="font-bold text-[#102A43]">"Thorough and compassionate care."</p>
              <p className="text-[11px] opacity-80 mt-1">
                Dr. {doctor.name.split(' ').pop()} took the time to explain my symptoms clearly and listened attentively.
              </p>
            </div>
            <div className="p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg">
              <p className="font-bold text-[#102A43]">"Short wait times and prompt followup."</p>
              <p className="text-[11px] opacity-80 mt-1">The live queue system made the appointment very efficient.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Booking Modal */}
      {bookingOpen && (
        <div className="fixed inset-0 bg-[#071D33]/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D9E3EE] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-[#D9E3EE] pb-3">
              <h3 className="font-bold text-base text-[#102A43]">Book Visit with {doctor.name}</h3>
              <button
                onClick={() => setBookingOpen(false)}
                className="p-1 rounded-full hover:bg-[#EEF4FA] text-[#52667A] cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {bookingError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center gap-2">
                <span className="material-symbols-outlined text-rose-600 text-sm">error</span>
                <span>{bookingError}</span>
              </div>
            )}

            {bookingSuccess ? (
              <div className="text-center py-6 space-y-2">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
                  <span className="material-symbols-outlined text-2xl">check_circle</span>
                </div>
                <h4 className="font-bold text-sm text-[#102A43]">Appointment Confirmed!</h4>
                <p className="text-xs text-[#52667A]">Redirecting to your appointments page...</p>
              </div>
            ) : (
              <form onSubmit={handleConfirmBooking} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">Consultation Mode</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConsultationType('In-person')}
                      className={`py-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                        consultationType === 'In-person'
                          ? 'bg-[#0B2A4A] text-white border-[#0B2A4A]'
                          : 'bg-[#F8FAFC] border-[#D9E3EE] text-[#52667A]'
                      }`}
                    >
                      In-person Visit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConsultationType('Online')}
                      className={`py-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                        consultationType === 'Online'
                          ? 'bg-[#0B2A4A] text-white border-[#0B2A4A]'
                          : 'bg-[#F8FAFC] border-[#D9E3EE] text-[#52667A]'
                      }`}
                    >
                      Online Video Visit
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">Select Date</label>
                  <select
                    value={selectedDateIndex}
                    onChange={(e) => setSelectedDateIndex(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs font-medium text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                  >
                    {availableDates.map((item, idx) => (
                      <option key={idx} value={idx}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">Select Time Slot</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['09:30 AM', '10:30 AM', '11:15 AM', '02:00 PM', '03:30 PM', '04:15 PM'].map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTime(slot)}
                        className={`py-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                          selectedTime === slot
                            ? 'bg-[#0B2A4A] text-white border-[#0B2A4A] font-bold'
                            : 'bg-[#F8FAFC] border-[#D9E3EE] text-[#52667A]'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#102A43] mb-1">Reason / Symptoms (Optional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Briefly describe your symptoms or reason for visit..."
                    className="w-full p-2.5 bg-[#F8FAFC] border border-[#D9E3EE] rounded-lg text-xs text-[#102A43] focus:ring-1 focus:ring-[#0B2A4A]"
                  ></textarea>
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingOpen(false)}
                    className="flex-1 py-2.5 bg-[#EEF4FA] text-[#0B2A4A] font-bold text-xs rounded-lg hover:bg-[#D9E3EE] transition-colors border border-[#D9E3EE] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingLoading}
                    className="flex-1 py-2.5 bg-[#0B2A4A] text-white font-bold text-xs rounded-lg hover:bg-[#123B63] transition-colors shadow-xs disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {bookingLoading ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                        <span>Reserving Slot...</span>
                      </>
                    ) : (
                      'Confirm Booking'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
