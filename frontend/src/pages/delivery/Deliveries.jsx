// Deliveries page (Module 2, Member-4): shows the right view for the logged-in role

import { Link } from "react-router-dom";
import { getCurrentUser } from "./deliveryApi";
import { cardStyle, headingStyle, mutedStyle } from "./DeliveryParts";
import NgoDeliveries from "./NgoDeliveries";
import VolunteerDeliveries from "./VolunteerDeliveries";
import DonorDeliveries from "./DonorDeliveries";

function Deliveries() {
  const user = getCurrentUser();

  if (!user) {
    return (
      <div className={`${cardStyle} p-8`}>
        <h2 className={`text-2xl font-bold ${headingStyle}`}>Please log in</h2>
        <p className={`mt-2 ${mutedStyle}`}>
          You need to be logged in to see deliveries.
        </p>
        <Link
          to="/login"
          className={`inline-block mt-4 font-semibold ${headingStyle} hover:underline`}
        >
          Go to login →
        </Link>
      </div>
    );
  }

  if (user.role === "ngo") return <NgoDeliveries />;
  if (user.role === "volunteer") return <VolunteerDeliveries />;
  if (user.role === "donor") return <DonorDeliveries />;

  return (
    <div className={`${cardStyle} p-8`}>
      <h2 className={`text-2xl font-bold ${headingStyle}`}>Deliveries</h2>
      <p className={`mt-2 ${mutedStyle}`}>
        Deliveries are handled by donors, NGOs and volunteers.
      </p>
    </div>
  );
}

export default Deliveries;
