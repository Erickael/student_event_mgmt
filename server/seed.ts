import "reflect-metadata";
import bcrypt from "bcryptjs";
import { AppDataSource } from "./data-source";
import { AlumniProfile } from "./entities/AlumniProfile";
import { Event } from "./entities/Event";
import { EventRegistration, RegistrationStatus } from "./entities/EventRegistration";
import { JobPost } from "./entities/JobPost";
import { User, UserRole } from "./entities/User";

const demoPassword = "EventDemo1";

async function seed(): Promise<void> {
  await AppDataSource.initialize();

  try {
    await AppDataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const userSeeds: Array<{
        email: string;
        name: string;
        role: UserRole;
        collegeId: string;
      }> = [
        {
          email: "user1@example.test",
          name: "user1",
          role: UserRole.STUDENT,
          collegeId: "college1",
        },
        {
          email: "user2@example.test",
          name: "user2",
          role: UserRole.STUDENT,
          collegeId: "college1",
        },
        {
          email: "user3@example.test",
          name: "user3",
          role: UserRole.STUDENT,
          collegeId: "college2",
        },
        {
          email: "user4@example.test",
          name: "user4",
          role: UserRole.ALUMNI,
          collegeId: "college1",
        },
        {
          email: "user5@example.test",
          name: "user5",
          role: UserRole.ADMIN,
          collegeId: "college1",
        },
      ];
      const passwordHash = await bcrypt.hash(demoPassword, 10);
      const seedUsers: User[] = [];

      for (const userSeed of userSeeds) {
        let user = await users.findOneBy({ email: userSeed.email });
        if (!user) {
          user = users.create({
            name: userSeed.name,
            email: userSeed.email,
            role: userSeed.role,
            college_id: userSeed.collegeId,
            password_hash: passwordHash,
            is_verified: true,
            refresh_token: null,
          });
          user = await users.save(user);
        }
        seedUsers.push(user);
      }

      const alumni = seedUsers[3];
      const existingProfile = await manager
        .getRepository(AlumniProfile)
        .findOneBy({ user_id: alumni.user_id });
      let profile = existingProfile;
      if (!profile) {
        profile = await manager.getRepository(AlumniProfile).save(
          manager.getRepository(AlumniProfile).create({
            user_id: alumni.user_id,
            graduation_year: 2020,
            degree: "degree1",
            company: "company1",
            designation: "designation1",
            linkedin_url: null,
            bio: "alumni profile 1",
            profile_pic_url: null,
          }),
        );
      }

      const jobs = manager.getRepository(JobPost);
      const existingJob = await jobs.findOneBy({
        title: "job1",
        alumni_id: profile.alumni_id,
      });
      if (!existingJob) {
        await jobs.save(
          jobs.create({
            alumni_id: profile.alumni_id,
            title: "job1",
            company: "company1",
            location: "location1",
            description: "job description 1",
            deadline: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
          }),
        );
      }

      const eventRepository = manager.getRepository(Event);
      const events: Event[] = [];
      for (let index = 1; index <= 12; index += 1) {
        let event = await eventRepository.findOneBy({ title: `event${index}` });
        if (!event) {
          const eventDate = new Date();
          eventDate.setDate(eventDate.getDate() + index * 7);
          eventDate.setHours(10, 0, 0, 0);
          const registrationDeadline = new Date(eventDate);
          registrationDeadline.setDate(registrationDeadline.getDate() - 1);

          event = await eventRepository.save(
            eventRepository.create({
              title: `event${index}`,
              description: `event${index} description`,
              date: eventDate,
              venue: `venue${index}`,
              capacity: index === 1 ? 2 : 20,
              organizer_id: seedUsers[4].user_id,
              category: `category${((index - 1) % 4) + 1}`,
              registration_deadline: registrationDeadline,
              banner_url: null,
            }),
          );
        }
        events.push(event);
      }

      const registrationRepository = manager.getRepository(EventRegistration);
      const registrationSeeds: Array<{
        user: User;
        event: Event;
        status: RegistrationStatus;
      }> = [
        {
          user: seedUsers[0],
          event: events[0],
          status: RegistrationStatus.CONFIRMED,
        },
        {
          user: seedUsers[1],
          event: events[0],
          status: RegistrationStatus.CONFIRMED,
        },
        {
          user: seedUsers[2],
          event: events[0],
          status: RegistrationStatus.WAITLISTED,
        },
        {
          user: seedUsers[0],
          event: events[1],
          status: RegistrationStatus.CONFIRMED,
        },
        {
          user: seedUsers[1],
          event: events[1],
          status: RegistrationStatus.CONFIRMED,
        },
        {
          user: seedUsers[2],
          event: events[1],
          status: RegistrationStatus.WAITLISTED,
        },
        {
          user: seedUsers[0],
          event: events[2],
          status: RegistrationStatus.CONFIRMED,
        },
      ];

      for (const registrationSeed of registrationSeeds) {
        const existing = await registrationRepository.findOneBy({
          user_id: registrationSeed.user.user_id,
          event_id: registrationSeed.event.event_id,
        });
        if (!existing) {
          await registrationRepository.save(
            registrationRepository.create({
              user_id: registrationSeed.user.user_id,
              event_id: registrationSeed.event.event_id,
              status: registrationSeed.status,
            }),
          );
        }
      }
    });

    console.log("Demo records are seeded. Existing records were preserved.");
    console.log("Demo login: user1@example.test / EventDemo1");
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error("Database seed failed:", error);
  process.exitCode = 1;
});
