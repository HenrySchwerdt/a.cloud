use std::borrow::Borrow;
use std::collections::HashMap;
use std::hash::Hash;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, Instant};

use mail_auth::dkim::DomainKey;
use mail_auth::dmarc::DmarcRecord;
use mail_auth::dns::TxtRecordParser;
use mail_auth::hickory_resolver::proto::op::ResponseCode;
use mail_auth::spf::SpfRecord;
use mail_auth::{
    DnsCache, DnsError, DnssecStatus, Error, MessageAuthenticator, Mx, Negative, RecordSet,
    ResolverCache, TxtRecord,
};

const FIXTURE_LIFETIME: Duration = Duration::from_secs(86_400);

type Answer<T> = Result<RecordSet<T>, Negative>;

pub struct MapCache<K, V> {
    entries: Mutex<HashMap<K, (V, Instant)>>,
    on_miss: Option<V>,
}

impl<K, V> MapCache<K, V> {
    fn new(on_miss: Option<V>) -> Self {
        Self {
            entries: Mutex::new(HashMap::new()),
            on_miss,
        }
    }
}

impl<K: Hash + Eq, V: Clone> ResolverCache<K, V> for MapCache<K, V> {
    fn get<Q>(&self, name: &Q) -> Option<V>
    where
        K: Borrow<Q>,
        Q: Hash + Eq + ?Sized,
    {
        let entries = self.entries.lock().unwrap_or_else(PoisonError::into_inner);
        match entries.get(name) {
            Some((value, expires)) if *expires > Instant::now() => Some(value.clone()),
            _ => self.on_miss.clone(),
        }
    }

    fn remove<Q>(&self, name: &Q) -> Option<V>
    where
        K: Borrow<Q>,
        Q: Hash + Eq + ?Sized,
    {
        self.entries
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .remove(name)
            .map(|(value, _)| value)
    }

    fn insert(&self, key: K, value: V, valid_until: Instant) {
        let mut entries = self.entries.lock().unwrap_or_else(PoisonError::into_inner);
        if entries.len() >= 50_000 {
            let now = Instant::now();
            entries.retain(|_, (_, expires)| *expires > now);
        }
        entries.insert(key, (value, valid_until));
    }
}

pub struct Records {
    pub txt: MapCache<Box<str>, TxtRecord>,
    pub mx: MapCache<Box<str>, Answer<Mx>>,
    pub ipv4: MapCache<Box<str>, Answer<Ipv4Addr>>,
    pub ipv6: MapCache<Box<str>, Answer<Ipv6Addr>>,
    pub ptr: MapCache<IpAddr, Answer<Box<str>>>,
}

impl DnsCache for Records {
    type Txt = MapCache<Box<str>, TxtRecord>;
    type Mx = MapCache<Box<str>, Answer<Mx>>;
    type Ipv4 = MapCache<Box<str>, Answer<Ipv4Addr>>;
    type Ipv6 = MapCache<Box<str>, Answer<Ipv6Addr>>;
    type Ptr = MapCache<IpAddr, Answer<Box<str>>>;

    fn txt(&self) -> Option<&Self::Txt> {
        Some(&self.txt)
    }

    fn mx(&self) -> Option<&Self::Mx> {
        Some(&self.mx)
    }

    fn ipv4(&self) -> Option<&Self::Ipv4> {
        Some(&self.ipv4)
    }

    fn ipv6(&self) -> Option<&Self::Ipv6> {
        Some(&self.ipv6)
    }

    fn ptr(&self) -> Option<&Self::Ptr> {
        Some(&self.ptr)
    }
}

fn fqdn(name: &str) -> Box<str> {
    let lower = name.to_ascii_lowercase();
    if lower.ends_with('.') {
        lower.into()
    } else {
        format!("{lower}.").into()
    }
}

fn nxdomain() -> Negative {
    Negative {
        code: ResponseCode::NXDomain,
    }
}

impl Records {
    pub fn open() -> Self {
        Self {
            txt: MapCache::new(None),
            mx: MapCache::new(None),
            ipv4: MapCache::new(None),
            ipv6: MapCache::new(None),
            ptr: MapCache::new(None),
        }
    }

    pub fn closed() -> Self {
        Self {
            txt: MapCache::new(Some(TxtRecord::Error(Error::Dns(
                DnsError::RecordNotFound(ResponseCode::NXDomain),
            )))),
            mx: MapCache::new(Some(Err(nxdomain()))),
            ipv4: MapCache::new(Some(Err(nxdomain()))),
            ipv6: MapCache::new(Some(Err(nxdomain()))),
            ptr: MapCache::new(Some(Err(nxdomain()))),
        }
    }

    fn until() -> Instant {
        Instant::now() + FIXTURE_LIFETIME
    }

    pub fn put_txt(&self, name: &str, record: TxtRecord) {
        self.txt.insert(fqdn(name), record, Self::until());
    }

    pub fn put_spf(&self, name: &str, text: &str) {
        self.put_txt(name, SpfRecord::parse(text.as_bytes()).into());
    }

    pub fn put_dmarc(&self, name: &str, text: &str) {
        self.put_txt(name, DmarcRecord::parse(text.as_bytes()).into());
    }

    pub fn put_mta_sts(&self, name: &str, text: &str) {
        self.put_txt(
            name,
            mail_auth::mta_sts::MtaStsRecord::parse(text.as_bytes()).into(),
        );
    }

    pub fn put_dkim_key(&self, name: &str, text: &str) {
        self.put_txt(name, DomainKey::parse(text.as_bytes()).into());
    }

    pub fn put_mx(&self, name: &str, exchanges: &[&str]) {
        let mx = Mx {
            exchanges: exchanges.iter().map(|e| Box::<str>::from(*e)).collect(),
            preference: 10,
        };
        let set = RecordSet {
            records: Arc::from(vec![mx]),
            dnssec_status: DnssecStatus::Indeterminate,
        };
        self.mx.insert(fqdn(name), Ok(set), Self::until());
    }

    pub fn put_address(&self, name: &str, address: IpAddr) {
        match address {
            IpAddr::V4(v4) => {
                let set = RecordSet {
                    records: Arc::from(vec![v4]),
                    dnssec_status: DnssecStatus::Indeterminate,
                };
                self.ipv4.insert(fqdn(name), Ok(set), Self::until());
            }
            IpAddr::V6(v6) => {
                let set = RecordSet {
                    records: Arc::from(vec![v6]),
                    dnssec_status: DnssecStatus::Indeterminate,
                };
                self.ipv6.insert(fqdn(name), Ok(set), Self::until());
            }
        }
    }
}

#[derive(Clone)]
pub struct Dns {
    pub authenticator: MessageAuthenticator,
    pub records: Arc<Records>,
}

impl Dns {
    pub fn system() -> Result<Self, String> {
        let authenticator =
            MessageAuthenticator::new_system_conf().map_err(|error| error.to_string())?;
        Ok(Self {
            authenticator,
            records: Arc::new(Records::open()),
        })
    }

    pub fn fixture(records: Arc<Records>) -> Result<Self, String> {
        let authenticator =
            MessageAuthenticator::new_system_conf().map_err(|error| error.to_string())?;
        Ok(Self {
            authenticator,
            records,
        })
    }
}
