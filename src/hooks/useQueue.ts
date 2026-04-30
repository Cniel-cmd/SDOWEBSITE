import { useState, useEffect, useMemo, useRef } from 'react';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  doc, 
  setDoc,
  updateDoc, 
  getDoc,
  serverTimestamp, 
  getDocs,
  limit,
  writeBatch,
  Timestamp
} from 'firebase/firestore';
import { db, handleFirestoreError } from '../lib/firebase';
import { deleteDoc } from 'firebase/firestore';
import { getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { Ticket, TicketStatus, OperationType, Department, PriorityStatus } from '../types';
import { DEPARTMENTS, DEPARTMENT_PINS } from '../constants';
import { resolveDept } from '../constants/departmentMap';



function getMillis(value: Timestamp | any | undefined): number {
  return value && typeof value.toMillis === 'function' ? value.toMillis() : 0;
}

function getDateString(value: Timestamp | any | undefined): string {
  return value && typeof value.toDate === 'function' ? value.toDate().toLocaleString() : '';
}

export function useQueue() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [lastAddedTicket, setLastAddedTicket] = useState<Ticket | null>(null);
  const [lastCalledTicket, setLastCalledTicket] = useState<Ticket | null>(null);
  const [myTicketIds, setMyTicketIds] = useState<string[]>([]);
  const [lastResetInfo, setLastResetInfo] = useState<{ date: Date; by: string } | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [departmentPins, setDepartmentPins] = useState<Record<Department, string>>(DEPARTMENT_PINS);
  const [isLoadingPins, setIsLoadingPins] = useState(true);
  const chimeRef = useRef<HTMLAudioElement | null>(null);
  const [displayVideoUrl, setDisplayVideoUrl] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<{ text: string; targets: string[] }>({ text: '', targets: [] });
  const storage = getStorage();

  

  // Sound Logic
  useEffect(() => {
    chimeRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
  }, []);

  const playChime = () => {
    if (chimeRef.current) {
      chimeRef.current.currentTime = 0;
      chimeRef.current.play().catch(e => console.log('Sound play blocked:', e));
    }
  };

  // Real-time listener for tickets
  useEffect(() => {
    const q = query(collection(db, 'tickets'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      // detect added docs to notify staff dashboards
      let latestAdded: Ticket | null = null;
      const ticketList = snapshot.docs.map(doc => ({
        ...doc.data(),
        docId: doc.id
      })) as Ticket[];
      snapshot.docChanges().forEach(change => {
        if (change.type === 'added') {
          const data = { ...change.doc.data(), docId: change.doc.id } as Ticket;
          if (data.status === 'Waiting') {
            latestAdded = data;
          }
        }
      });
      setTickets(ticketList);
      if (latestAdded) setLastAddedTicket(latestAdded);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'tickets');
    });
    return () => unsubscribe();
  }, []);

  // Listen for cross-client last-called notifications so display boards hear recalls
  useEffect(() => {
    try {
      const lastCalledRef = doc(db, 'system_settings', 'last_called');
      const unsub = onSnapshot(lastCalledRef, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data && data.ticket) {
          setLastCalledTicket(data.ticket as Ticket);
          // play a local chime when last_called changes (clients can opt to mute)
          try { playChime(); } catch (e) { /* ignore */ }
        }
      }, (err) => console.error('Failed listening to last_called:', err));
      return () => unsub();
    } catch (err) {
      // ignore transient errors
    }
  }, []);

  // Persistence for visitor tickets
  useEffect(() => {
    const savedIds = localStorage.getItem('deped_my_tickets');
    if (savedIds) {
      try {
        setMyTicketIds(JSON.parse(savedIds));
      } catch (e) {
        localStorage.removeItem('deped_my_tickets');
      }
    }
  }, []);

  useEffect(() => {
    const loadDepartmentPins = async () => {
      try {
        const pinsRef = doc(db, 'system_settings', 'department_pins');
        const pinsSnap = await getDoc(pinsRef);
        if (pinsSnap.exists()) {
          const data = pinsSnap.data();
          let loadedPins = (Object.keys(DEPARTMENT_PINS) as Array<Department>).reduce((acc, dept) => {
            acc[dept] = data[dept] || DEPARTMENT_PINS[dept];
            return acc;
          }, {} as Record<Department, string>);
          
          await setDoc(pinsRef, loadedPins);
          
          setDepartmentPins(loadedPins);
        } else {
          await setDoc(pinsRef, DEPARTMENT_PINS);
          setDepartmentPins(DEPARTMENT_PINS);
        }
      } catch (err) {
        console.error('Failed to load department pins:', err);
      } finally {
        setIsLoadingPins(false);
      }
    };

    loadDepartmentPins();
    // load announcement (text + targets)
    const loadAnnouncement = async () => {
      try {
        const docRef = doc(db, 'system_settings', 'announcement');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          setAnnouncement({ text: data?.text || '', targets: Array.isArray(data?.targets) ? data.targets : [] });
        }
      } catch (err) {
        console.error('Failed to load announcement:', err);
      }
    };
    loadAnnouncement().catch(err => console.error(err));
    // realtime listener so changes to announcement propagate to clients immediately
    try {
      const annRef = doc(db, 'system_settings', 'announcement');
      const unsubAnn = onSnapshot(annRef, (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setAnnouncement({ text: data?.text || '', targets: Array.isArray(data?.targets) ? data.targets : [] });
      }, (err) => {
        console.error('Announcement listener error:', err);
      });
      // ensure we cleanup when effect unmounts
      // push unsub to a ref via simple approach: return from inner async? instead, handle below by storing unsub and calling on outer cleanup
      // We'll attach unsub to window for cleanup in this simplified pattern
      (window as any).__deped_unsub_ann = unsubAnn;
    } catch (err) {
      // ignore
    }
    // load display video URL from system settings
    const loadDisplayVideo = async () => {
      try {
        const docRef = doc(db, 'system_settings', 'display_video');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data && data.url) {
            setDisplayVideoUrl(data.url);
            return;
          }
        }

        // Fallback only when there is no URL configured in Firestore.
        if (process.env.NODE_ENV !== 'production') {
          const sample = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
          setDisplayVideoUrl(sample);
        } else {
          setDisplayVideoUrl(null);
        }
      } catch (err) {
        console.error('Failed to load display video:', err);
      }
    };
    loadDisplayVideo().catch(err => console.error(err));
  }, []);

  // cleanup any snapshot listeners attached above (announcement)
  useEffect(() => {
    return () => {
      const u = (window as any).__deped_unsub_ann;
      if (typeof u === 'function') u();
    };
  }, []);

  useEffect(() => {
    checkAutoClear();
  }, []);

  const updateDepartmentPin = async (dept: Department, pin: string) => {
    const normalizedPin = pin.trim();
    const pinsRef = doc(db, 'system_settings', 'department_pins');
    await setDoc(pinsRef, { [dept]: normalizedPin }, { merge: true });
    setDepartmentPins(prev => ({ ...prev, [dept]: normalizedPin }));
  };

  const uploadDisplayVideo = async (file: File, onProgress?: (p: number) => void) => {
    if (!file) throw new Error('No file provided');
    const fileRef = storageRef(storage, `display_videos/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(fileRef, file);

    return new Promise<string>((resolve, reject) => {
      uploadTask.on('state_changed', (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        onProgress && onProgress(progress);
      }, (error) => {
        reject(error);
      }, async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          const storagePath = uploadTask.snapshot.ref.fullPath;
          const docRef = doc(db, 'system_settings', 'display_video');
          await setDoc(docRef, { url, storagePath }, { merge: true });
          setDisplayVideoUrl(url);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      });
    });
  };

  const deleteDisplayVideo = async () => {
    try {
      const docRef = doc(db, 'system_settings', 'display_video');
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        setDisplayVideoUrl(null);
        return;
      }
      const data = snap.data();
      const storagePath = data?.storagePath || null;
      if (storagePath) {
        try {
          const objRef = storageRef(storage, storagePath);
          await deleteObject(objRef);
        } catch (err) {
          // ignore deletion errors but log
          console.warn('Failed to delete storage object:', err);
        }
      }
      await setDoc(docRef, { url: null, storagePath: null }, { merge: true });
      setDisplayVideoUrl(null);
    } catch (err) {
      console.error('Failed to delete display video:', err);
      throw err;
    }
  };

  const setDisplayVideoUrlDirect = async (url: string | null) => {
    try {
      const docRef = doc(db, 'system_settings', 'display_video');
      await setDoc(docRef, { url: url || null, storagePath: null }, { merge: true });
      setDisplayVideoUrl(url);
    } catch (err) {
      console.error('Failed to set display video URL directly:', err);
      throw err;
    }
  };

  const setAnnouncementText = async (text: string, targets: string[] = []) => {
    try {
      const docRef = doc(db, 'system_settings', 'announcement');
      await setDoc(docRef, { text: text || null, targets }, { merge: true });
      setAnnouncement({ text: text || '', targets });
    } catch (err) {
      console.error('Failed to set announcement:', err);
      throw err;
    }
  };

  const resetDepartmentPins = async () => {
    setIsLoadingPins(true);
    try {
      const pinsRef = doc(db, 'system_settings', 'department_pins');
      await setDoc(pinsRef, DEPARTMENT_PINS);
      setDepartmentPins(DEPARTMENT_PINS);
    } catch (err) {
      console.error('Failed to reset department pins:', err);
      throw err;
    } finally {
      setIsLoadingPins(false);
    }
  };

  const issueTicket = async (
  dept: Department,
  visitorData: { 
    name: string; 
    id: string; 
    purpose: string; 
    priority: PriorityStatus; 
    subDepartment?: string | null 
  }
) => {
  // Filter tickets by normalized department
  const deptTickets = tickets.filter(t => resolveDept(t.department) === resolveDept(dept));
  // Generate a random 3-digit ticket number (100-999) and avoid collisions within current dept tickets
  const existingNumbers = new Set(deptTickets.map(t => t.ticketNumber));
  let randNum = 0;
  for (let i = 0; i < 20; i++) {
    const candidate = Math.floor(Math.random() * 900) + 100;
    if (!existingNumbers.has(candidate)) {
      randNum = candidate;
      break;
    }
  }
  // fallback: if collision persists, pick next sequential number beyond 100
  if (!randNum) {
    let candidate = 100;
    while (existingNumbers.has(candidate)) candidate++;
    randNum = candidate;
  }
  const ticketId = `${dept}-${randNum}`;

  const newTicket = {
    id: ticketId,
    ticketNumber: randNum,
    department: resolveDept(dept),              // ✅ normalized main department
    subDepartment: visitorData.subDepartment || null, // ✅ specific sub-department
    visitorName: visitorData.name,
    visitorId: visitorData.id,
    purpose: visitorData.purpose,
    priorityStatus: visitorData.priority,
    status: 'Waiting' as TicketStatus,
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, 'tickets'), newTicket);
  setMyTicketIds(prev => [...new Set([...prev, docRef.id])]);

  return { ...newTicket, docId: docRef.id } as Ticket;
};


  const cancelTicket = async (ticketDocId: string) => {
    setIsCancelling(true);
    try {
      const ticketRef = doc(db, 'tickets', ticketDocId);
      await updateDoc(ticketRef, { 
        status: 'Cancelled' as TicketStatus,
        cancelledAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'tickets');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleNext = async (dept: Department, subDept: string | null) => {
    try {
      // Only filter by main/normalized department. Staff should see/call tickets
      // for the department they selected at login regardless of subDepartment.
      const normalizedDept = resolveDept(dept);

          const waitingTickets = tickets
            .filter(t =>
              // match main department first
              t.department === normalizedDept &&
              // if a sub-department is provided for the staff/dashboard, enforce it (case-insensitive)
              (subDept ? (t.subDepartment || '').toString().trim().toUpperCase() === subDept.toString().trim().toUpperCase() : true) &&
              t.status === 'Waiting'
            )
            .sort((a, b) => {
                if (a.priorityStatus === 'Priority' && b.priorityStatus === 'Regular') return -1;
                if (a.priorityStatus === 'Regular' && b.priorityStatus === 'Priority') return 1;
                return getMillis(a.createdAt) - getMillis(b.createdAt);
            });

        if (waitingTickets.length > 0) {
            // Ensure no active ticket exists for this dept/subDept before calling next
            const nextTicket = waitingTickets[0];
            const hasActive = tickets.some(t =>
              t.status === 'In Progress' &&
              resolveDept(t.department) === normalizedDept &&
              (subDept ? (t.subDepartment || '').toString().trim().toUpperCase() === subDept.toString().trim().toUpperCase() : true)
            );
            if (hasActive) {
              console.log('Cannot call next: there is already an active ticket for this department/sub-department.');
              return;
            }
            await updateDoc(doc(db, 'tickets', nextTicket.docId), {
                status: 'In Progress',
                servedAt: serverTimestamp()
            });
            playChime(); // Play sound when ticket is called
            setLastCalledTicket(nextTicket);
            // notify other clients (display boards) about this call
            try {
              const lcRef = doc(db, 'system_settings', 'last_called');
              await setDoc(lcRef, { ticketDocId: nextTicket.docId, ticket: nextTicket, ts: serverTimestamp() }, { merge: true });
            } catch (err) {
              console.warn('Failed to write last_called:', err);
            }
            console.log(`Ticket ${nextTicket.id} is now In Progress.`);
        } else {
            console.log(`No waiting tickets found for department: ${dept}`);
        }
    } catch (err) {
        console.error(`Error processing next ticket for department ${dept}:`, err);
    }
  };

  // Call a specific ticket by docId (mark In Progress)
  const callTicket = async (ticketDocId: string, force: boolean = false) => {
    try {
      const target = tickets.find(t => t.docId === ticketDocId);
      if (!target) {
        console.warn('Ticket not found for call:', ticketDocId);
        return;
      }
      const normalizedDept = resolveDept(target.department);
      const targetSub = (target.subDepartment || null);

      // Prevent calling if there's already an active ticket for this dept/subDept
      const hasActive = tickets.some(t =>
        t.status === 'In Progress' &&
        resolveDept(t.department) === normalizedDept &&
        (targetSub ? (t.subDepartment || '').toString().trim().toUpperCase() === targetSub.toString().trim().toUpperCase() : true)
      );
      if (hasActive && !force) {
        console.log('Cannot call ticket: there is already an active ticket for this department/sub-department.');
        return;
      }

      const ticketRef = doc(db, 'tickets', ticketDocId);
      await updateDoc(ticketRef, {
        status: 'In Progress',
        servedAt: serverTimestamp()
      });
      playChime();
      setLastCalledTicket(target);
      // write last_called so other clients (display) can react
      try {
        const lcRef = doc(db, 'system_settings', 'last_called');
        await setDoc(lcRef, { ticketDocId: ticketDocId, ticket: target, ts: serverTimestamp() }, { merge: true });
      } catch (err) {
        console.warn('Failed to write last_called doc:', err);
      }
      console.log(`Ticket ${ticketDocId} was called.`);
    } catch (err) {
      console.error('Failed to call ticket:', err);
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticketDocId}`);
    }
  };

  const handleComplete = async (ticketDocId: string) => {
    try {
      await updateDoc(doc(db, 'tickets', ticketDocId), {
        status: 'Completed',
        completedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticketDocId}`);
    }
  };

  const handleAutoClear = async () => {
    setIsResetting(true);
    try {
      const ticketsRef = collection(db, 'tickets');
      const snapshot = await getDocs(ticketsRef);
      if (snapshot.empty) {
        setIsResetting(false);
        return;
      }
      const docs = snapshot.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = docs.slice(i, i + 400);
        chunk.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
      const metaRef = doc(db, 'system_settings', 'queue_metadata');
      await setDoc(metaRef, { lastResetTimestamp: serverTimestamp(), resetBy: 'System' }, { merge: true });
      setLastResetInfo({ date: new Date(), by: 'System' });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'tickets');
    } finally {
      setIsResetting(false);
    }
  };

  const deleteTicket = async (ticketDocId: string) => {
    try {
      await updateDoc(doc(db, 'tickets', ticketDocId), {
        status: 'Deleted',
        deletedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Failed to delete(ticket->trash):', err);
      throw err;
    }
  };

  const restoreTicket = async (ticketDocId: string) => {
    try {
      await updateDoc(doc(db, 'tickets', ticketDocId), {
        status: 'Cancelled',
        deletedAt: null
      });
    } catch (err) {
      console.error('Failed to restore ticket:', err);
      throw err;
    }
  };

  const permanentlyDeleteTicket = async (ticketDocId: string) => {
    try {
      await deleteDoc(doc(db, 'tickets', ticketDocId));
    } catch (err) {
      console.error('Failed to permanently delete ticket:', err);
      throw err;
    }
  };

  const handleManualReset = async (adminName: string = 'Admin Unit') => {
    setIsResetting(true);
    try {
      const ticketsRef = collection(db, 'tickets');
      const snapshot = await getDocs(ticketsRef);
      if (snapshot.empty) {
        setIsResetting(false);
        return;
      }
      const docs = snapshot.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = docs.slice(i, i + 400);
        chunk.forEach(d => batch.delete(d.ref));
        await batch.commit();
      }
      const metaRef = doc(db, 'system_settings', 'queue_metadata');
      await setDoc(metaRef, { lastResetTimestamp: serverTimestamp(), resetBy: adminName }, { merge: true });
      setLastResetInfo({ date: new Date(), by: adminName });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'tickets');
    } finally {
      setIsResetting(false);
    }
  };

  const checkAutoClear = async () => {
    try {
      const metaRef = doc(db, 'system_settings', 'queue_metadata');
      const metaSnap = await getDoc(metaRef);
      if (metaSnap.exists()) {
        const data = metaSnap.data();
        const lastReset = data.lastResetTimestamp?.toDate();
        if (lastReset) {
          setLastResetInfo({ date: lastReset, by: data.resetBy || 'System' });
          const now = new Date();
          const diffDays = (now.getTime() - lastReset.getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays >= 3) await handleAutoClear();
        }
      } else {
        await setDoc(metaRef, { lastResetTimestamp: serverTimestamp(), resetBy: 'System' });
        setLastResetInfo({ date: new Date(), by: 'System' });
      }
    } catch (err) {
      console.error('Error checking auto-clear:', err);
    }
  };

  return {
    tickets,
    myTicketIds,
    lastResetInfo,
    isResetting,
    isCancelling,
    departmentPins,
    isLoadingPins,
    issueTicket,
    cancelTicket,
    displayVideoUrl,
    uploadDisplayVideo,
    deleteDisplayVideo,
    setDisplayVideoUrlDirect,
    handleNext,
    callTicket,
    handleComplete,
    updateDepartmentPin,
    resetDepartmentPins,
    handleAutoClear,
    handleManualReset,
    checkAutoClear,
    playChime,
    lastAddedTicket,
    lastCalledTicket,
    announcement,
    setAnnouncement: setAnnouncementText,
    deleteTicket,
    restoreTicket,
    permanentlyDeleteTicket
  };
  
}
