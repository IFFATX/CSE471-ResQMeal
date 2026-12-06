import FoodClaims from '../FoodClaims'
import MyListings from './MyListings'

export default function DonorDashboard() {
  return (
    <div className="space-y-8">
      <MyListings />
      <FoodClaims embedded defaultTab="donor" />
    </div>
  )
}
