// Works out how much time is left in a deal.
//
// endsAt - when the deal ends, in milliseconds
// now    - the current time, in milliseconds
//
// Returns { hours, minutes, seconds } as whole numbers,
// or null if the deal has ended.
//
// Examples:
//   getTimeLeft(5000, 2000)     -> { hours: 0, minutes: 0, seconds: 3 }
//   getTimeLeft(3661000, 0)     -> { hours: 1, minutes: 1, seconds: 1 }
//   getTimeLeft(108000000, 0)   -> { hours: 30, minutes: 0, seconds: 0 }
//   getTimeLeft(2000, 2000)     -> null
export function getTimeLeft(endsAt, now) {
  const difference = endsAt - now;

  if (difference <= 0) {
    return null;
  }

  const totalSeconds = Math.floor(difference / 1000);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds };
}

