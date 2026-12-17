
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Search,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  X,
  MapPin,
  Image as ImageIcon,
  ExternalLink,
  UserRound,
  HeartPulse,
  Navigation,
} from "lucide-react";

import { adminService } from "../../services/admin.service";
import { API_BASE_URL } from "../../services/api";

const STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "AMBULANCE_ASSIGNED",
  "AMBULANCE_ON_THE_WAY",
  "AMBULANCE_ARRIVED",
  "COMPLETED",
  "CANCELLED",
];

const TYPES = [
  "MEDICAL",
  "ROAD_ACCIDENT",
  "FIRE",
  "RESCUE",
  "OTHER",
];

const NEXT = {
  SUBMITTED: ["UNDER_REVIEW", "CANCELLED"],
  UNDER_REVIEW: ["AMBULANCE_ASSIGNED", "CANCELLED"],
  AMBULANCE_ASSIGNED: ["AMBULANCE_ON_THE_WAY", "CANCELLED"],
  AMBULANCE_ON_THE_WAY: ["AMBULANCE_ARRIVED", "CANCELLED"],
  AMBULANCE_ARRIVED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

const label = (value = "") =>
  String(value)
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const date = (value) =>
  value
    ? new Date(value).toLocaleString("en-PK", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

const attachmentUrl = (value) => {
  if (!value) return "#";

  if (/^https?:\/\//i.test(value)) return value;

  return new URL(
    value.startsWith("/") ? value : `/${value}`,
    new URL(API_BASE_URL).origin
  ).toString();
};

const getCoordinates = (location) => {
  if (
    location?.latitude == null ||
    location?.longitude == null
  ) {
    return null;
  }

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180 ||
    (latitude === 0 && longitude === 0)
  ) {
    return null;
  }

  return { latitude, longitude };
};

const getMapUrl = (location) => {
  if (location?.mapUrl) return location.mapUrl;

  const coordinates = getCoordinates(location);

  if (!coordinates) return null;

  return `https://www.google.com/maps?q=${coordinates.latitude},${coordinates.longitude}`;
};

const getLocationStatusText = (status) => {
  const statuses = {
    GPS_HIGH_ACCURACY: "High accuracy GPS",
    GPS_ACCEPTABLE: "Acceptable GPS accuracy",
    GPS_LOW_ACCURACY: "Low accuracy GPS",
    GPS_ACCURACY_UNKNOWN: "GPS received; accuracy unavailable",
    GPS_RECEIVED_ADDRESS_UNAVAILABLE:
      "GPS received; address unavailable",
    NOT_CONFIRMED: "Coordinates not confirmed",
    NOT_PROVIDED: "Location not provided",
  };

  return statuses[status] || label(status || "Unknown");
};

function Status({ value }) {
  return (
    <span className={`status-pill status-${value?.toLowerCase()}`}>
      {label(value)}
    </span>
  );
}

function ReportingBadge({ value }) {
  const isSomeoneElse = value === "SOMEONE_ELSE";

  return (
    <span
      className={`status-pill ${
        isSomeoneElse
          ? "status-under_review"
          : "status-ambulance_arrived"
      }`}
    >
      {isSomeoneElse ? "SOS: Someone Else" : "SOS: Myself"}
    </span>
  );
}

function MedicalValue({ value }) {
  if (value == null || value === "") return "Not provided";

  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "None recorded";
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => `${label(key)}: ${String(item)}`)
      .join(", ");
  }

  return String(value);
}

function MedicalInformation({ snapshot }) {
  if (!snapshot || typeof snapshot !== "object") {
    return (
      <p className="muted-copy">
        No saved medical information was included in this emergency record.
      </p>
    );
  }

  const fields = [
    ["Blood group", snapshot.bloodGroup],
    ["Medical conditions", snapshot.conditions],
    ["Allergies", snapshot.allergies],
    ["Medications", snapshot.medications],
    ["Medical notes", snapshot.medicalNotes],
    ["Snapshot captured", date(snapshot.capturedAt)],
  ];

  return (
    <div className="detail-grid">
      {fields.map(([name, value]) => (
        <div key={name}>
          <small>{name}</small>
          <strong>{MedicalValue({ value })}</strong>
        </div>
      ))}
    </div>
  );
}

function LocationDetails({ locations = [], location }) {
  const allLocations =
    locations.length > 0
      ? locations
      : location
        ? [location]
        : [];

  if (!allLocations.length) {
    return (
      <p className="muted-copy">
        No GPS location was saved with this emergency.
      </p>
    );
  }

  return (
    <div className="location-list">
      {allLocations.map((loc, index) => {
        const coordinates = getCoordinates(loc);
        const mapUrl = getMapUrl(loc);

        return (
          <div className="location-entry" key={loc.id || index}>
            <p>
              <strong>
                {index === 0
                  ? "Latest reported location"
                  : `Location ${index + 1}`}
              </strong>
            </p>

            <p>
              <MapPin size={15} />{" "}
              {loc.address || "Readable address unavailable"}
            </p>

            {coordinates && (
              <>
                <p>
                  <Navigation size={15} /> Latitude:{" "}
                  {coordinates.latitude.toFixed(6)} | Longitude:{" "}
                  {coordinates.longitude.toFixed(6)}
                </p>

                <p>
                  <small>
                    GPS accuracy:{" "}
                    {loc.accuracy != null
                      ? `${Number(loc.accuracy).toFixed(1)} metres`
                      : "Not provided"}
                  </small>
                </p>

                <p>
                  <small>
                    Location quality:{" "}
                    {getLocationStatusText(loc.locationStatus)}
                  </small>
                </p>
              </>
            )}

            <p>
              <small>
                Recorded: {date(loc.recordedAt)}
              </small>
            </p>

            {mapUrl && (
              <a href={mapUrl} target="_blank" rel="noreferrer">
                Open GPS coordinates in Google Maps{" "}
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function EmergenciesPage() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
    limit: 10,
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await adminService.getEmergencies({
        page,
        limit: 10,
        search,
        status,
        type,
      });

      setRows(data.emergencies || []);

      setPagination(
        data.pagination || {
          page: 1,
          total: 0,
          totalPages: 1,
          limit: 10,
        }
      );
    } catch (err) {
      setError(err.message || "Could not load emergency records.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, type]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id) => {
    setSelected(null);
    setDetailLoading(true);
    setError("");

    try {
      const data = await adminService.getEmergency(id);
      setSelected(data.emergency || data);
    } catch (err) {
      setError(err.message || "Could not load emergency details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const update = async (nextStatus) => {
    if (!selected) return;

    setUpdating(true);
    setError("");

    try {
      await adminService.updateEmergencyStatus(
        selected.id,
        nextStatus
      );

      await openDetail(selected.id);
      await load();
    } catch (err) {
      setError(err.message || "Could not update emergency status.");
    } finally {
      setUpdating(false);
    }
  };

  const detail = selected?.emergency || selected;
  const patient = detail?.patient;

  const reportingType =
    detail?.reportingType || patient?.reportingType || "SELF";

  const medicalSnapshot =
    detail?.patientMedicalSnapshot ||
    patient?.medicalSnapshot ||
    null;

  return (
    <div className="module-page">
      <div className="module-heading">
        <div>
          <span className="eyebrow">OPERATIONS</span>
          <h2>Emergency management</h2>
          <p>
            Review incoming SOS requests, patient information,
            reported locations and emergency status.
          </p>
        </div>

        <button
          className="secondary-button"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <section className="module-toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            value={search}
            placeholder="Search reference, description, citizen or patient"
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
          />
        </div>

        <select
          value={status}
          onChange={(event) => {
            setPage(1);
            setStatus(event.target.value);
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>
              {label(item)}
            </option>
          ))}
        </select>

        <select
          value={type}
          onChange={(event) => {
            setPage(1);
            setType(event.target.value);
          }}
        >
          <option value="">All types</option>
          {TYPES.map((item) => (
            <option key={item} value={item}>
              {label(item)}
            </option>
          ))}
        </select>

        <span className="result-count">
          {pagination.total || 0} records
        </span>
      </section>

      {error && (
        <div className="module-alert">
          <AlertTriangle size={17} />
          {error}
          <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      <section className="module-card table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reference / Date</th>
                <th>Emergency</th>
                <th>SOS category</th>
                <th>Citizen</th>
                <th>Location</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="table-state">
                    Loading emergency records...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan="7" className="table-state">
                    No emergency records match these filters.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const coordinates = getCoordinates(row.location);

                  return (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.referenceNumber}</strong>
                        <small>{date(row.createdAt)}</small>
                      </td>

                      <td>
                        <strong>{label(row.type)}</strong>
                        <small>
                          {row.description || "No description provided"}
                        </small>
                      </td>

                      <td>
                        <ReportingBadge value={row.reportingType} />
                        {row.patient?.name && (
                          <small>Patient: {row.patient.name}</small>
                        )}
                      </td>

                      <td>
                        <strong>{row.citizen?.fullName || "—"}</strong>
                        <small>
                          {row.citizen?.phone ||
                            row.citizen?.email ||
                            "—"}
                        </small>
                      </td>

                      <td>
                        {row.location?.address ||
                          (coordinates
                            ? `${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}`
                            : "Location not provided")}
                      </td>

                      <td>
                        <Status value={row.status} />
                      </td>

                      <td>
                        <button
                          className="icon-button"
                          title="View details"
                          onClick={() => openDetail(row.id)}
                        >
                          <Eye size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="table-pagination">
          <span>
            Page {pagination.page || page} of{" "}
            {Math.max(1, pagination.totalPages || 1)}
          </span>

          <div>
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
            >
              <ChevronLeft size={17} />
            </button>

            <button
              disabled={
                page >= (pagination.totalPages || 1) || loading
              }
              onClick={() => setPage((current) => current + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      {(selected || detailLoading) && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelected(null);
            }
          }}
        >
          <section className="detail-modal">
            <header>
              <div>
                <span className="eyebrow">INCIDENT RECORD</span>
                <h3>
                  {detail?.referenceNumber || "Emergency details"}
                </h3>
              </div>

              <button
                className="icon-button"
                onClick={() => setSelected(null)}
              >
                <X size={20} />
              </button>
            </header>

            {detailLoading ? (
              <div className="table-state">
                Loading incident details...
              </div>
            ) : (
              detail && (
                <>
                  <div className="detail-section">
                    <h4>
                      <AlertTriangle size={16} /> SOS reporting category
                    </h4>

                    <ReportingBadge value={reportingType} />

                    <p>
                      {reportingType === "SOMEONE_ELSE"
                        ? "The citizen submitted this emergency on behalf of another person."
                        : "The citizen submitted this emergency for themselves."}
                    </p>
                  </div>

                  <div className="detail-grid">
                    <div>
                      <small>Emergency type</small>
                      <strong>{label(detail.type)}</strong>
                    </div>

                    <div>
                      <small>Current status</small>
                      <Status value={detail.status} />
                    </div>

                    <div>
                      <small>Reported</small>
                      <strong>{date(detail.createdAt)}</strong>
                    </div>

                    <div>
                      <small>Affected people</small>
                      <strong>{detail.affectedCount ?? "—"}</strong>
                    </div>

                    <div>
                      <small>Submission source</small>
                      <strong>{label(detail.submissionSource || "ONLINE")}</strong>
                    </div>

                    <div>
                      <small>Original occurrence</small>
                      <strong>{date(detail.occurredAt || detail.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="detail-section">
                    <h4>Incident description</h4>
                    <p>
                      {detail.description || "No description provided."}
                    </p>
                  </div>

                  <div className="detail-section">
                    <h4>
                      <UserRound size={16} /> Reporting citizen
                    </h4>

                    <p>
                      <strong>{detail.citizen?.fullName || "—"}</strong>
                    </p>

                    <p>
                      Phone: {detail.citizen?.user?.phone || "—"}
                    </p>

                    <p>
                      Email: {detail.citizen?.user?.email || "—"}
                    </p>

                    <p>
                      Registered address:{" "}
                      {detail.citizen?.address || "Not provided"}
                    </p>
                  </div>

                  <div className="detail-section">
                    <h4>
                      <HeartPulse size={16} /> Patient information
                    </h4>

                    {reportingType === "SOMEONE_ELSE" ? (
                      <>
                        <p>
                          <strong>Patient name:</strong>{" "}
                          {patient?.name || "Not provided"}
                        </p>

                        <p>
                          <strong>Patient age:</strong>{" "}
                          {patient?.age ?? "Not provided"}
                        </p>

                        <p>
                          <strong>Patient notes:</strong>{" "}
                          {patient?.notes || "No patient notes provided."}
                        </p>
                      </>
                    ) : detail.medicalInfoConsent ? (
                      <>
                        <p>
                          <strong>Medical information consent:</strong>{" "}
                          Provided
                        </p>

                        {medicalSnapshot ? (
                          <MedicalInformation snapshot={medicalSnapshot} />
                        ) : (
                          <p className="muted-copy">
                            Consent was provided, but no saved medical
                            profile snapshot was available when this SOS
                            was created.
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="muted-copy">
                        The citizen did not consent to share their saved
                        medical profile with this emergency request.
                      </p>
                    )}
                  </div>

                  {detail.assessment && (
                    <div className="detail-section">
                      <h4>Emergency assessment</h4>

                      <p>
                        <strong>Patient conscious:</strong>{" "}
                        {detail.assessment.patientConscious == null
                          ? "Not answered"
                          : detail.assessment.patientConscious
                            ? "Yes"
                            : "No"}
                      </p>

                      <p>
                        <strong>Breathing normally:</strong>{" "}
                        {detail.assessment.breathingNormally == null
                          ? "Not answered"
                          : detail.assessment.breathingNormally
                            ? "Yes"
                            : "No"}
                      </p>

                      <p>
                        <strong>Severe bleeding:</strong>{" "}
                        {detail.assessment.severeBleeding == null
                          ? "Not answered"
                          : detail.assessment.severeBleeding
                            ? "Yes"
                            : "No"}
                      </p>

                      <p>
                        <strong>Immediate danger:</strong>{" "}
                        {detail.assessment.immediateDanger == null
                          ? "Not answered"
                          : detail.assessment.immediateDanger
                            ? "Yes"
                            : "No"}
                      </p>

                      <p>
                        <strong>Additional details:</strong>{" "}
                        {detail.assessment.additionalDetails ||
                          "None provided"}
                      </p>
                    </div>
                  )}

                  <div className="detail-section">
                    <h4>
                      <MapPin size={16} /> Reported GPS location
                    </h4>

                    <LocationDetails
                      locations={detail.locations || []}
                      location={detail.location}
                    />
                  </div>

                  {!!detail.images?.length && (
                    <div className="detail-section">
                      <h4>
                        <ImageIcon size={16} /> Attached images
                      </h4>

                      <div className="image-list">
                        {detail.images.map((image, index) => (
                          <a
                            key={image.id || index}
                            href={attachmentUrl(image.imageUrl || image.url)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Attachment {index + 1}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {detail.submissionSource === "OFFLINE_SYNC" && (
                    <div className="detail-section">
                      <h4>Offline submission information</h4>

                      <p>
                        <strong>1122 call status:</strong>{" "}
                        {label(detail.offlineCallStatus)}
                      </p>

                      <p>
                        <strong>Eligible for dispatch review:</strong>{" "}
                        {detail.dispatchEligible ? "Yes" : "No"}
                      </p>

                      <p>
                        <strong>Received by server:</strong>{" "}
                        {date(detail.receivedAt)}
                      </p>
                    </div>
                  )}

                  <div className="detail-section">
                    <h4>Update incident status</h4>

                    <p className="muted-copy">
                      Only status transitions allowed by the backend
                      are available.
                    </p>

                    <div className="transition-actions">
                      {(NEXT[detail.status] || []).map((nextStatus) => (
                        <button
                          key={nextStatus}
                          className={
                            nextStatus === "CANCELLED"
                              ? "danger-button"
                              : "primary-button"
                          }
                          disabled={updating}
                          onClick={() => update(nextStatus)}
                        >
                          {updating ? "Updating..." : label(nextStatus)}
                        </button>
                      ))}

                      {!(NEXT[detail.status] || []).length && (
                        <span className="muted-copy">
                          This incident is closed. No further status
                          changes are permitted.
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )
            )}
          </section>
        </div>
      )}
    </div>
  );
}
