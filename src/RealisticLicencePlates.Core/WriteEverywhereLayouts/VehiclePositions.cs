using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>Where the plates sit on one vehicle or prop. Knows no country.</summary>
    public sealed class VehiclePosition
    {
        public string Prefab;
        public VehicleKind Kind;
        public PlatePosition Front;
        public PlatePosition Rear;

        public PlateSlot SlotOf(bool front)
        {
            if (Kind == VehicleKind.Motorcycle) return PlateSlot.Motorcycle;
            if (Kind == VehicleKind.Narrow) return front ? PlateSlot.NarrowFront : PlateSlot.NarrowRear;
            return front ? PlateSlot.Front : PlateSlot.Rear;
        }
    }

    public sealed class PlatePosition
    {
        /// <summary>x, y, z in metres on the vehicle.</summary>
        public double[] Position;
        public double TiltUpDegrees;
        /// <summary>0 looks straight ahead (front) or back (rear); positive turns the face towards the vehicle's right.</summary>
        public double TurnRightDegrees;
    }
}
