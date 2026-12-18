import { randomUUID as uid } from "node:crypto";
import {
  clientSchema,
  projectSchema,
  schemas,
  today,
  totals,
  type Client,
  type Project,
  type Kind,
  type Row,
} from "../domain/model";
export function examples() {
  const clients: Client[] = [],
    projects: Project[] = [];
  const samples = [
    [
      "Sharma Residence",
      "Amit Sharma",
      "Vaishali Nagar, Jaipur",
      "sharma",
      "Construction",
      72,
      "Plaster",
      3250000,
      2450000,
      145000,
    ],
    [
      "Verma Heights",
      "Neha Verma",
      "Mansarovar, Jaipur",
      "verma",
      "Construction",
      38,
      "Structure",
      2400000,
      1150000,
      76000,
    ],
    [
      "Gupta Villa",
      "Sanjay Gupta",
      "Malviya Nagar, Jaipur",
      "gupta",
      "Finishing",
      90,
      "Painting",
      4200000,
      3800000,
      85000,
    ],
    [
      "Kapoor House",
      "Karan Kapoor",
      "Jagatpura, Jaipur",
      "kapoor",
      "Construction",
      54,
      "Brickwork",
      2000000,
      1050000,
      12000,
    ],
  ] as const;
  samples.forEach(
    (
      [
        name,
        owner,
        location,
        cover,
        status,
        percent,
        stage,
        contractValue,
        paid,
        monthly,
      ],
      i,
    ) => {
      const client = {
        id: uid(),
        ...clientSchema.parse({ name: owner, address: location }),
      };
      clients.push(client);
      const base = projectSchema.parse({
        name,
        clientId: client.id,
        location,
        length: 50,
        width: [30, 25, 40, 20][i],
        floors: 2,
        bedrooms: 3,
        bathrooms: 3,
        features: [
          "Kitchen",
          "Parking",
          "Living room",
          "Staircase",
          "Pooja room",
        ],
        status,
        road: "North",
        roadWidth: 30,
        budget: contractValue * 0.9,
        contractValue,
        start: today(-150 + i * 17),
        target: today(60 + i * 17),
      });
      const rows: Row[] = [];
      function add(kind: Kind, data: object, days = 0) {
        const row = {
          kind,
          id: uid(),
          created: new Date(Date.now() + days * 86400000).toISOString(),
          ...schemas[kind].parse({ date: today(days), ...data }),
        } as Row;
        rows.unshift(row);
        return row.id;
      }
      add(
        "payment",
        { method: "Bank", milestone: "Advance", amount: paid * 0.4 },
        -135 + i * 17,
      );
      add(
        "payment",
        { method: "Bank", milestone: "Structure", amount: paid * 0.35 },
        -65 + i * 12,
      );
      add(
        "payment",
        { method: "UPI", milestone: stage, amount: paid * 0.25 },
        -12 + i * 4,
      );
      add(
        "expense",
        {
          category: "Civil work",
          person: "Om Construction",
          amount: paid * 0.48,
        },
        -76 + i * 12,
      );
      add(
        "expense",
        {
          category: "Material",
          person: "Rajasthan Traders",
          amount: paid * 0.23,
        },
        -41 + i * 2,
      );
      add("expense", {
        category: "Subcontractor",
        person: "Suresh Kumar",
        amount: monthly,
      });
      add(
        "boq",
        {
          name: "RCC & masonry",
          category: "Civil work",
          unit: "sq ft",
          quantity: 1800 + i * 120,
          rate: 670,
        },
        -120,
      );
      add(
        "boq",
        {
          name: "Electrical fittings",
          category: "Electrical",
          unit: "point",
          quantity: 100,
          rate: 780,
        },
        -119,
      );
      add(
        "boq",
        {
          name: "Floor tiles",
          category: "Flooring",
          unit: "sq ft",
          quantity: 1400 + i * 100,
          rate: 95,
        },
        -118,
      );
      const cement = add(
        "material",
        { name: "Cement", unit: "bags", threshold: 20 },
        -45,
      );
      add(
        "movement",
        {
          type: "Purchase",
          materialId: cement,
          quantity: 150,
          rate: 365,
          supplier: "Shree Traders",
        },
        -32,
      );
      add(
        "movement",
        {
          type: "Consumption",
          materialId: cement,
          quantity: [134, 70, 115, 80][i],
        },
        -3,
      );
      const workerId = add(
        "worker",
        {
          name: ["Ramesh Kumar", "Amit Singh", "Raju Meena", "Manoj Lal"][i],
          model: "Daily",
          rate: 850,
          role: "Mason",
        },
        -36,
      );
      add("attendance", { workerId, status: "Present" }, -1);
      add("wage", { workerId, type: "Advance", amount: 500 }, -1);
      add("task", {
        name: [
          "प्लास्टर की जाँच",
          "स्लैब की ढलाई",
          "पेंट का रंग फाइनल करें",
          "ईंटों की डिलीवरी",
        ][i],
        stage,
        due: today(),
        status: "Pending",
      });
      add(
        "task",
        {
          name: ["दरवाज़े का माप", "सीमेंट की खरीद", "फाइनल सफ़ाई", "पाइप की जाँच"][
            i
          ],
          stage,
          due: today(i === 1 ? -1 : i + 2),
          status: "In progress",
          percent: 25,
        },
        -4,
      );
      add(
        "progress",
        {
          stage,
          percent,
          notes: [
            "First floor plaster",
            "Columns in progress",
            "Final paint coat",
            "Ground floor walls",
          ][i],
        },
        -i,
      );
      projects.push({
        ...base,
        rows,
        cover,
        id: uid(),
        archived: false,
        totals: totals({ ...base, rows }),
      });
    },
  );
  return { clients, projects };
}
