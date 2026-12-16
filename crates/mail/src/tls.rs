use std::io;
use std::path::Path;
use std::sync::Arc;

use rustls::ServerConfig;
use rustls::crypto::aws_lc_rs;
use rustls::pki_types::pem::PemObject;
use rustls::pki_types::{CertificateDer, PrivateKeyDer};

pub fn server_config(cert_pem: &Path, key_pem: &Path) -> io::Result<Arc<ServerConfig>> {
    let certificates = CertificateDer::pem_file_iter(cert_pem)
        .map_err(into_io)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(into_io)?;
    if certificates.is_empty() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "the certificate file holds no certificate",
        ));
    }
    let key = PrivateKeyDer::from_pem_file(key_pem).map_err(into_io)?;
    let config = ServerConfig::builder_with_provider(Arc::new(aws_lc_rs::default_provider()))
        .with_safe_default_protocol_versions()
        .map_err(into_io)?
        .with_no_client_auth()
        .with_single_cert(certificates, key)
        .map_err(into_io)?;
    Ok(Arc::new(config))
}

fn into_io(error: impl std::error::Error + Send + Sync + 'static) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, error)
}
